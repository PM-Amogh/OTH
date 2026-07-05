#!/usr/bin/env python3
"""
Outage Detection Engine
Detects internet outages from multiple data sources
"""
import os
import sys
import json
import asyncio
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Set
from collections import defaultdict, deque
import numpy as np

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from engines.base_engine import BaseEngine
from models.anomaly import Anomaly

class OutageEngine(BaseEngine):
    """
    Engine for detecting internet outages
    Combines data from IODA, Mozilla, and RIPE Atlas
    """
    
    def __init__(self, config_path: str = None):
        super().__init__("outage", config_path)
        
        # Configuration
        self.window_size = self.config.get('window_size', 3600)  # 1 hour
        self.outage_threshold = self.config.get('outage_threshold', 0.3)  # 30% drop
        self.min_duration = self.config.get('min_duration', 300)  # 5 minutes
        
        # State tracking
        self.country_baselines = {}
        self.asn_baselines = {}
        self.recent_metrics = defaultdict(lambda: deque(maxlen=100))
        self.active_outages = {}
        
        self.logger.info("OutageEngine initialized")
    
    async def initialize(self):
        """
        Initialize engine connections
        """
        await super().initialize()
        
        # Subscribe to multiple topics
        self.consumer.subscribe([
            'internet-outages',      # IODA data
            'mozilla-outages',       # Mozilla telemetry
            'ripe-atlas-results'     # RIPE Atlas measurements
        ])
        
        # Load baselines
        await self._load_baselines()
        
        self.logger.info("OutageEngine started")
    
    async def process_message(self, message):
        """
        Process incoming message from any source
        """
        try:
            data = json.loads(message.value().decode('utf-8'))
            source = data.get('source')
            
            if source == 'ioda':
                await self._process_ioda_data(data)
            elif source == 'mozilla':
                await self._process_mozilla_data(data)
            elif source == 'ripe_atlas':
                await self._process_ripe_data(data)
                
        except Exception as e:
            self.logger.error(f"Error processing message: {e}", exc_info=True)
    
    async def _process_ioda_data(self, data):
        """
        Process IODA outage data
        """
        timestamp = datetime.fromisoformat(data['timestamp'])
        outages = data.get('outages', [])
        
        for outage in outages:
            country = outage.get('country_code')
            asn = outage.get('asn')
            
            # Store metrics
            metric_key = f"{country}_{asn}" if asn else country
            self.recent_metrics[metric_key].append({
                'timestamp': timestamp,
                'outage_detected': outage.get('outage_detected', False),
                'severity': outage.get('severity', 'low'),
                'metrics': outage.get('metrics', {})
            })
            
            # Check if this is a new outage or continuing
            if outage.get('outage_detected'):
                await self._validate_outage(metric_key, country, asn, timestamp, outage)
    
    async def _process_mozilla_data(self, data):
        """
        Process Mozilla outage data
        """
        timestamp = datetime.fromisoformat(data['timestamp'])
        records = data.get('records', [])
        
        for record in records:
            country = record.get('country_code')
            city = record.get('city_name')
            
            # Check for significant drop in DNS success rate
            dns_ratio = record.get('dns_success_ratio', 1.0)
            active_hours = record.get('active_hours_ratio', 1.0)
            
            if dns_ratio < self.outage_threshold or active_hours < self.outage_threshold:
                metric_key = f"{country}_{city}" if city else country
                
                self.recent_metrics[metric_key].append({
                    'timestamp': timestamp,
                    'dns_ratio': dns_ratio,
                    'active_hours': active_hours,
                    'source': 'mozilla'
                })
                
                # Check if this is a potential outage
                await self._check_mozilla_outage(metric_key, country, city, timestamp, record)
    
    async def _process_ripe_data(self, data):
        """
        Process RIPE Atlas measurement data
        """
        # RIPE Atlas provides active measurements (ping, traceroute)
        # Useful for confirming outages detected by other sources
        pass
    
    async def _validate_outage(self, metric_key: str, country: str, asn: int, 
                              timestamp: datetime, outage_data: Dict):
        """
        Validate if an outage is real (cross-reference with other sources)
        """
        # Check if we already have an active outage for this region/ASN
        outage_key = f"{country}_{asn}" if asn else country
        
        if outage_key in self.active_outages:
            # Update existing outage
            self.active_outages[outage_key]['last_seen'] = timestamp
            self.active_outages[outage_key]['confirmations'] += 1
        else:
            # Potential new outage - need confirmation
            recent = list(self.recent_metrics[metric_key])
            
            # Look for confirmation from other sources in last 10 minutes
            confirmations = 0
            for record in recent[-10:]:
                if record.get('source') == 'mozilla':
                    dns_ratio = record.get('dns_ratio', 1.0)
                    if dns_ratio < self.outage_threshold:
                        confirmations += 1
            
            # If we have at least one confirmation, create outage
            if confirmations >= 1:
                anomaly = Anomaly(
                    type='internet_outage',
                    severity=outage_data.get('severity', 'high'),
                    country_code=country,
                    asn=asn,
                    timestamp=timestamp,
                    metrics={
                        'source': 'ioda',
                        'confirmations': confirmations,
                        'outage_data': outage_data
                    },
                    description=f'Internet outage detected in {country}' + (f' for AS{asn}' if asn else '')
                )
                
                await self._publish_anomaly(anomaly)
                
                # Track active outage
                self.active_outages[outage_key] = {
                    'first_seen': timestamp,
                    'last_seen': timestamp,
                    'confirmations': 1,
                    'anomaly_id': anomaly.anomaly_id
                }
    
    async def _check_mozilla_outage(self, metric_key: str, country: str, city: str,
                                   timestamp: datetime, record: Dict):
        """
        Check if Mozilla data indicates an outage
        """
        dns_ratio = record.get('dns_success_ratio', 1.0)
        
        if dns_ratio < self.outage_threshold:
            # Potential outage - check if IODA also detected it
            recent = list(self.recent_metrics[metric_key])
            
            ioda_detected = False
            for r in recent[-20:]:
                if r.get('source') == 'ioda' and r.get('outage_detected'):
                    ioda_detected = True
                    break
            
            if ioda_detected:
                location = f"{city}, {country}" if city else country
                
                anomaly = Anomaly(
                    type='internet_outage',
                    severity='high',
                    country_code=country,
                    location_name=location,
                    timestamp=timestamp,
                    metrics={
                        'source': 'mozilla',
                        'dns_success_ratio': dns_ratio,
                        'active_hours_ratio': record.get('active_hours_ratio'),
                        'ioda_confirmed': True
                    },
                    description=f'Internet outage detected in {location}'
                )
                
                await self._publish_anomaly(anomaly)
    
    async def _load_baselines(self):
        """
        Load baseline metrics for countries and ASNs
        """
        try:
            # Load country baselines
            rows = await self.db.fetch(
                "SELECT country_code, baseline_data FROM baseline_models WHERE model_type = 'outage_country'"
            )
            
            for row in rows:
                self.country_baselines[row['country_code']] = row['baseline_data']
            
            # Load ASN baselines
            rows = await self.db.fetch(
                "SELECT asn, baseline_data FROM baseline_models WHERE model_type = 'outage_asn'"
            )
            
            for row in rows:
                self.asn_baselines[row['asn']] = row['baseline_data']
            
            self.logger.info(f"Loaded baselines for {len(self.country_baselines)} countries and {len(self.asn_baselines)} ASNs")
            
        except Exception as e:
            self.logger.error(f"Failed to load baselines: {e}")
    
    async def cleanup(self):
        """
        Cleanup resources
        """
        self.logger.info("Cleaning up OutageEngine")
        await super().cleanup()


if __name__ == "__main__":
    async def main():
        engine = OutageEngine()
        await engine.initialize()
        
        try:
            await engine.run()
        except KeyboardInterrupt:
            engine.logger.info("Received interrupt signal")
        finally:
            await engine.cleanup()
    
    asyncio.run(main())