// Test script to verify LLM intent parsing
async function testIntentParsing() {
  const messages = [
    "build sample-service for production",
    "what's the status?",
    "deploy api to staging",
    "help"
  ];

  console.log('🧪 Testing Intent Parsing API with LLM\n');

  for (const message of messages) {
    console.log(`\n📝 Testing: "${message}"`);
    console.log('─'.repeat(60));

    try {
      const startTime = Date.now();
      
      const response = await fetch('http://localhost:3000/api/agent/parse-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message })
      });

      const duration = Date.now() - startTime;
      
      if (response.ok) {
        const result = await response.json();
        console.log('✅ Success!');
        console.log(`⏱️  Duration: ${duration}ms`);
        console.log('📊 Parsed Intent:');
        console.log(JSON.stringify(result, null, 2));
      } else {
        const errorText = await response.text();
        console.error('❌ Error:', response.status, errorText);
      }
    } catch (error) {
      console.error('❌ Request failed:', error.message);
    }
  }
}

// Run the test
testIntentParsing().catch(console.error);
