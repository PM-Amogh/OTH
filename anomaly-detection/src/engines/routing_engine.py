#!/usr/bin/env python3
"""
Routing Anomaly Detection Engine
Detects BGP routing anomalies, hijacks, and instability
"""
import os
import sys
import json
import time
import asyncio
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Set
from collections import defaultdict, deque
import numpy as np
from kafka import KafkaConsumer, KafkaProducer
import redis.asyncio as redis
import asyncpg
import yaml

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engines.base_engine import BaseEngine
from models.anomaly import Anomaly
from utils.logger import setup_logger

class RoutingEngine(BaseEngine):
    """
    Engine for detecting BGP routing anomalies
    """
    
    def __init__(self, config_path: str = None):
        super().__init__("routing", config_path)
        
        # Configuration
        self.window_size = self.config.get('window_size', 3600)  # 1 hour in seconds
        self.flap_threshold = self.config.get('flap_threshold', 10)  # Updates per minute
        self.path_change_threshold = self.config.get('path_change_threshold', 5)  # Different paths
        self.hijack_sensitivity = self.config.get('hijack_sensitivity', 0.7)
        
        # State tracking
        self.prefix_history = defaultdict(lambda: deque(maxlen=1000))
        self.as_path_history = defaultdict(lambda: defaultdict(int))
        self.origin_as_history = defaultdict(lambda: defaultdict(int))
        self.prefix_first_seen = {}
        self.baseline_models = {}
        
        # ASN relationships (simplified)
        self.customer_asns = set()
        self.transit_asns = set()
        self.tier1_asns = {1, 174, 209, 286, 701, 1239, 1299, 2914, 3257, 3320, 3356, 5511, 6453, 6461, 6762, 6830, 7018}
        
        self.logger.info("RoutingEngine initialized")
    
    async def initialize(self):
        """
        Initialize engine connections and load baseline
        """
        await super().initialize()
        
        # Load baseline models from database
        await self._load_baseline_models()
        
        # Start consumer for BGP data
        self.consumer.subscribe(['raw-bgp-updates'])
        
        self.logger.info("RoutingEngine started")
    
    async def process_message(self, message):
        """
        Process incoming BGP message
        """
        try:
            data = json.loads(message.value().decode('utf-8'))
            
            for record in data.get('records', []):
                await self._analyze_record(record)
                
        except Exception as e:
            self.logger.error(f"Error processing message: {e}", exc_info=True)
    
    async def _analyze_record(self, record):
        """
        Analyze a single BGP record for anomalies
        """
        timestamp = datetime.fromtimestamp(record['timestamp'])
        prefix = record.get('prefix')
        
        if not prefix:
            return
        
        # Track first seen
        if prefix not in self.prefix_first_seen:
            self.prefix_first_seen[prefix] = timestamp
        
        # Store in history
        self.prefix_history[prefix].append({
            'timestamp': timestamp,
            'type': record['type'],
            'as_path': record['as_path'],
            'origin_as': record['origin_as'],
            'collector': record['collector']
        })
        
        # Run detection algorithms
        await asyncio.gather(
            self._detect_route_flapping(prefix),
            self._detect_path_changes(prefix),
            self._detect_hijack(prefix),
            self._detect_leak(prefix),
            self._detect_instability(prefix)
        )
    
    async def _detect_route_flapping(self, prefix: str):
        """
        Detect route flapping (rapid announcements/withdrawals)
        """
        history = list(self.prefix_history[prefix])
        if len(history) < 10:
            return
        
        # Look at recent history (last 5 minutes)
        now = datetime.utcnow()
        recent = [h for h in history if (now - h['timestamp']).seconds < 300]
        
        if len(recent) < 5:
            return
        
        # Calculate updates per minute
        time_span = (recent[-1]['timestamp'] - recent[0]['timestamp']).seconds
        if time_span == 0:
            return
        
        updates_per_minute = (len(recent) * 60) / time_span
        
        if updates_per_minute > self.flap_threshold:
            # Check if it's a new pattern or continuing
            severity = 'high' if updates_per_minute > self.flap_threshold * 2 else 'medium'
            
            anomaly = Anomaly(
                type='route_flapping',
                severity=severity,
                prefix=prefix,
                timestamp=now,
                metrics={
                    'updates_per_minute': updates_per_minute,
                    'total_updates': len(recent),
                    'time_span_seconds': time_span
                },
                description=f'Route flapping detected: {updates_per_minute:.1f} updates/minute'
            )
            
            await self._publish_anomaly(anomaly)
    
    async def _detect_path_changes(self, prefix: str):
        """
        Detect frequent AS path changes
        """
        history = list(self.prefix_history[prefix])
        if len(history) < 20:
            return
        
        # Track unique AS paths
        as_paths = set()
        for h in history[-50:]:  # Last 50 updates
            if h['as_path']:
                as_paths.add(tuple(h['as_path']))
        
        if len(as_paths) > self.path_change_threshold:
            severity = 'high' if len(as_paths) > self.path_change_threshold * 2 else 'medium'
            
            anomaly = Anomaly(
                type='frequent_path_changes',
                severity=severity,
                prefix=prefix,
                timestamp=datetime.utcnow(),
                metrics={
                    'unique_paths': len(as_paths),
                    'threshold': self.path_change_threshold
                },
                description=f'Frequent AS path changes: {len(as_paths)} different paths'
            )
            
            await self._publish_anomaly(anomaly)
    
    async def _detect_hijack(self, prefix: str):
        """
        Detect potential BGP hijacks
        """
        history = list(self.prefix_history[prefix])
        if len(history) < 10:
            return
        
        # Get current origin AS (most recent)
        current_origin = history[-1]['origin_as']
        
        # Get historical origins
        historical_origins = defaultdict(int)
        for h in history[:-1]:  # Exclude current
            if h['origin_as']:
                historical_origins[h['origin_as']] += 1
        
        if not historical_origins:
            return
        
        # Find most common historical origin
        most_common = max(historical_origins.items(), key=lambda x: x[1])
        
        # If origin changed and new origin is not in history
        if current_origin != most_common[0] and historical_origins[current_origin] == 0:
            # Check if new origin is suspicious
            if current_origin in self.tier1_asns:
                # Tier1 ASNs rarely hijack
                return
            
            # Check path length - hijacks often have short paths
            current_path = history[-1]['as_path']
            if len(current_path) < 3:  # Suspiciously short
                anomaly = Anomaly(
                    type='potential_hijack',
                    severity='critical',
                    prefix=prefix,
                    timestamp=datetime.utcnow(),
                    metrics={
                        'new_origin': current_origin,
                        'historical_origin': most_common[0],
                        'path_length': len(current_path),
                        'confidence': 0.8
                    },
                    description=f'Potential BGP hijack: origin changed to {current_origin}'
                )
                
                await self._publish_anomaly(anomaly)
    
    async def _detect_leak(self, prefix: str):
        """
        Detect potential route leaks
        """
        history = list(self.prefix_history[prefix])
        if len(history) < 5:
            return
        
        current = history[-1]
        if not current['as_path']:
            return
        
        as_path = current['as_path']
        
        # Check for path that goes through a customer then back to provider
        # Simplified: look for AS path with same AS appearing twice
        seen_asns = set()
        for i, asn in enumerate(as_path):
            if asn in seen_asns:
                # Possible loop
                anomaly = Anomaly(
                    type='route_leak',
                    severity='high',
                    prefix=prefix,
                    timestamp=datetime.utcnow(),
                    metrics={
                        'as_path': ' '.join(as_path),
                        'duplicate_asn': asn,
                        'position': i
                    },
                    description=f'Potential route leak: duplicate ASN {asn} in path'
                )
                
                await self._publish_anomaly(anomaly)
                break
            
            seen_asns.add(asn)
    
    async def _detect_instability(self, prefix: str):
        """
        Detect prefix instability using statistical methods
        """
        history = list(self.prefix_history[prefix])
        if len(history) < 100:
            return
        
        # Calculate update frequency over time
        timestamps = [h['timestamp'].timestamp() for h in history[-100:]]
        
        if len(timestamps) < 2:
            return
        
        # Calculate inter-arrival times
        intervals = np.diff(timestamps)
        
        if len(intervals) == 0:
            return
        
        # Calculate statistics
        mean_interval = np.mean(intervals)
        std_interval = np.std(intervals)
        cv = std_interval / mean_interval if mean_interval > 0 else 0
        
        # High coefficient of variation indicates instability
        if cv > 2.0:  # Highly variable
            anomaly = Anomaly(
                type='prefix_instability',
                severity='medium',
                prefix=prefix,
                timestamp=datetime.utcnow(),
                metrics={
                    'mean_interval': mean_interval,
                    'std_interval': std_interval,
                    'cv': cv
                },
                description=f'Prefix instability detected (CV: {cv:.2f})'
            )
            
            await self._publish_anomaly(anomaly)
    
    async def _load_baseline_models(self):
        """
        Load baseline models from database
        """
        try:
            # Query for baseline data
            rows = await self.db.fetch(
                "SELECT prefix, baseline_data FROM baseline_models WHERE model_type = 'routing'"
            )
            
            for row in rows:
                self.baseline_models[row['prefix']] = row['baseline_data']
            
            self.logger.info(f"Loaded {len(self.baseline_models)} baseline models")
            
        except Exception as e:
            self.logger.error(f"Failed to load baseline models: {e}")
    
    async def cleanup(self):
        """
        Cleanup resources
        """
        self.logger.info("Cleaning up RoutingEngine")
        await super().cleanup()


if __name__ == "__main__":
    async def main():
        engine = RoutingEngine()
        await engine.initialize()
        
        try:
            await engine.run()
        except KeyboardInterrupt:
            engine.logger.info("Received interrupt signal")
        finally:
            await engine.cleanup()
    
    asyncio.run(main())