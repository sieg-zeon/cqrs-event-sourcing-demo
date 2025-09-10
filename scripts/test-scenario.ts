import fetch from "node-fetch";

const COMMAND_API = "http://localhost:3010";
const QUERY_API = "http://localhost:3011";

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function testScenario() {
  console.log("🚀 Starting CQRS + Event Sourcing Demo Test Scenario");
  console.log("=".repeat(50));

  const accountId = "account-1";

  try {
    console.log("\n1️⃣ Initial balance check");
    let response = await fetch(`${QUERY_API}/balance?account_id=${accountId}`);
    let data = await response.json();
    console.log("Initial balance:", data);

    console.log("\n2️⃣ Deposit 100");
    response = await fetch(`${COMMAND_API}/deposit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ account_id: accountId, amount: 100 }),
    });
    data = await response.json();
    console.log("Deposit result:", data);

    await sleep(1000);

    console.log("\n3️⃣ Check balance after deposit");
    response = await fetch(`${QUERY_API}/balance?account_id=${accountId}`);
    data = await response.json();
    console.log("Balance after deposit:", data);

    console.log("\n4️⃣ Attempt to withdraw 200 (should fail - insufficient balance)");
    response = await fetch(`${COMMAND_API}/withdraw`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ account_id: accountId, amount: 200 }),
    });
    data = await response.json();
    console.log("Withdraw 200 result:", data);

    await sleep(1000);

    console.log("\n5️⃣ Check balance (should remain 100)");
    response = await fetch(`${QUERY_API}/balance?account_id=${accountId}`);
    data = await response.json();
    console.log("Balance after failed withdraw:", data);

    console.log("\n6️⃣ Withdraw 50 (should succeed)");
    response = await fetch(`${COMMAND_API}/withdraw`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ account_id: accountId, amount: 50 }),
    });
    data = await response.json();
    console.log("Withdraw 50 result:", data);

    await sleep(1000);

    console.log("\n7️⃣ Final balance check");
    response = await fetch(`${QUERY_API}/balance?account_id=${accountId}`);
    data = await response.json();
    console.log("Final balance:", data);

    console.log("\n✅ Test scenario completed successfully!");
  } catch (error) {
    console.error("❌ Error during test:", error);
  }
}

testScenario();
