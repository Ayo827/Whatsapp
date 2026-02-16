// send-whatsapp.js
const { Client, LocalAuth } = require("whatsapp-web.js");
const qrcode = require("qrcode-terminal");

const numbers = [
 ` +2348038826690
+2348183677327
+2348037953994
+2348034586077
+2348121595892
+2348126094050
+2348130502868
+2348034597452
+2347036474822
+2347011615194
2348061302234
+2348036157940
+2348189948635
+2348082665067
+2348035048690
+2349036695921
+2348182514536
+2347060723157
+2348166994007
+2348166994007
+2348168712731
+2348146769061
+2348121946604
+2347066171944
+2348169764342
+2348128267849
+2348030615178
+2347083314850
+2348137718195
+2348035484512
+2348099211014
+2348038764518
+2348061535635
+2348036600570
+2348162170965
+2347039484321
+2348036662113
+2348124479207
+2347069363028
+2348034218026
+2349069720797
+2347062904053
+2347031105629
+2348063604147
+2347039382858
+2348035377139
+2348063602190
+2347068067735
+2348100114339
+2348100114339`
];
const newNumbers = numbers[0]
  .split("+")
  .map(n => n.trim())
  .filter(n => n);

console.log(newNumbers);

const messageTemplate = () => 
`Dear valued customer,

Are you in need of a loan, or do you have an immediate need and you need a short-term loan?
At IBS Golden Company, we give loans to federal and state government workers.

For more information, please contact us.
Thank you, we look forward to your patronage.`;

const client = new Client({ authStrategy: new LocalAuth() });

client.on("qr", (qr) => qrcode.generate(qr, { small: true }));

// client.on("ready", async () => {
//   console.log("✅ WhatsApp is ready!");

//   for (const contact of newNumbers) {
//     try {
//       const chatId = '++2348096393' + "@c.us";
//       await client.sendMessage(chatId, messageTemplate());
//       console.log(`✅ Message sent to ${chatId}`);
//     } catch (error) {
//      console.error(`❌ Failed to send message t0:`, error.message);
//     }
//   }

//   console.log("🎯 All attempts completed (some may have failed).");
// });

client.on("ready", async () => {
  console.log("✅ WhatsApp is ready!");

  for (const contact of newNumbers) {
    const chatId = contact + "@c.us";
  try {
    const isRegistered = await client.isRegisteredUser(chatId);
    console.log("Is registered:", isRegistered);

    if (!isRegistered) {
      console.log("❌ This number is NOT registered on WhatsApp.");
    }

    await client.sendMessage(chatId, messageTemplate());
    console.log(`✅ Message sent to ${chatId}`);
  } catch (error) {
    console.error(`❌ Failed to send message:`, error.message);
  }
}
});

client.initialize();
