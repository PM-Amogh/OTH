process.env.KAFKAJS_NO_PARTITIONER_WARNING = '1';

let kafka = null;
let producer = null;
let consumer = null;
let isConnected = false;
let initAttempted = false;

const silenceKafkaLogs = () => {
  const originalConsoleError = console.error;
  console.error = (...args) => {
    if (args[0]?.includes?.('[Connection]') || args[0]?.includes?.('[BrokerPool]')) {
      return;
    }
    originalConsoleError.apply(console, args);
  };
};

const initKafka = async () => {
  if (initAttempted) return;
  initAttempted = true;
  
  silenceKafkaLogs();
  
  try {
    const { Kafka, logLevel } = require('kafkajs');
    
    kafka = new Kafka({
      clientId: 'overthehorizon-backend',
      brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(','),
      retry: { retries: 0 },
      connectionTimeout: 2000,
      authenticationTimeout: 2000,
      log: { level: logLevel.NOTHING }
    });

    producer = kafka.producer();
    consumer = kafka.consumer({ groupId: 'backend-group' });

    await producer.connect();
    await consumer.connect();
    isConnected = true;
    console.log('Kafka connected');
  } catch (e) {
    isConnected = false;
  }
};

const sendMessage = async (topic, messages) => {
  if (!isConnected || !producer) return;
  try {
    await producer.send({
      topic,
      messages: messages.map(msg => ({ value: JSON.stringify(msg) }))
    });
  } catch (e) {}
};

const subscribeToTopic = async (topic, fromBeginning = false) => {
  if (!isConnected || !consumer) return;
  await consumer.subscribe({ topic, fromBeginning });
};

const runConsumer = async (eachMessageHandler) => {
  if (!isConnected || !consumer) return;
  await consumer.run({ eachMessage: eachMessageHandler });
};

const disconnectKafka = async () => {
  try {
    if (producer) await producer.disconnect();
    if (consumer) await consumer.disconnect();
  } catch (e) {}
};

module.exports = {
  kafka,
  producer,
  consumer,
  initKafka,
  sendMessage,
  subscribeToTopic,
  runConsumer,
  disconnectKafka,
  isConnected: () => isConnected
};
