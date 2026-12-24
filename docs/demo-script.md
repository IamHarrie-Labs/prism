# Demo video script

About 2 minutes 45 seconds. The lines in quotes are what you say. Everything else is what's on screen.

Most of it is recorded on the test copy of Elysium, because the live board has no lender offers yet and a borrow needs one. The site shows a "Test copy of Elysium" banner the whole time, so leave it in the shot. The proof scene uses the real chain.

## Before you record

1. In one terminal run `npm run chain` and wait for `ready`. In a second one run `npm run dev:local`, then open `http://localhost:5178`.
2. Press Open app and choose Test wallet. It starts with 20 BEDROCK and 1,000 USDC.
3. In the panel on the right, pick the series "BEDROCK at $12.00" and split 1 BEDROCK. The Combine scene needs a slice from a second series.
4. In other tabs, open the [live proof page](https://useprism-app.vercel.app/proof) and the [first real split](https://elysium.kinetiq.xyz/tx/0x680885e4ebe34ed6998eed73b6e7f9394e49ab03b8e0c2c320203f981dc54f49).
5. Run `npm run verify` once and leave the result on screen in a terminal.

Record at 1440 by 900 with the browser at 100% zoom.

## 1. The problem (0:00 to 0:18)

Show the home page. Let the block open into its two halves.

"This is BEDROCK. It's one token with a basket of other tokens inside, and it's worth about ten dollars today. If I need cash, I can sell it, or borrow against it and hope I don't get liquidated on a bad day. I wanted another way, so I built Prism. It cuts the basket in two."

## 2. The idea (0:18 to 0:48)

Scroll to "One basket, four endings" and let it play. Each ending takes about seven seconds, so talk along with it.

"I lock one basket and pick a price. Let's say eight dollars. If it ends at fourteen, the safer slice gets eight and the upside slice gets the other six. If it ends at nine, that's eight and one. And if it crashes to five, the safer slice gets the basket and the upside slice gets nothing. So the safer one can still lose money, but the upside slice takes the first hit."

## 3. Split (0:48 to 1:08)

Go to the dashboard. Pick "BEDROCK at $8.00", type 2 in the Split tab and press Split. Wait for the two slices to show under Positions.

"Here's the app, running on a test copy of Elysium. I put in two BEDROCK, and I get two safer slices and two upside slices. They're normal tokens in my wallet. While I hold both, I can press Rejoin and get my basket back."

## 4. Borrow (1:08 to 1:42)

Open the Borrow tab and type 4. Stop on the numbers for a second: you receive 31 USDC, the buy-back price is 32 USDC, liquidation says None. Press Borrow.

"This is the part I care about most. A lender has already left an offer here. I deposit four BEDROCK and I get thirty-one dollars now. If I pay thirty-two before the date, my baskets come back. If the price crashes tomorrow, nobody can liquidate me. And if I never pay, I keep the thirty-one dollars and the baskets go to auction. That was a split and a sale in one transaction."

## 5. Combine (1:42 to 2:06)

Open Combine. Type 0.5 for the safer slice at $8 and 0.5 for the safer slice at $12. Press Create composite and wait for the success message.

"Slices can go back into Montra too. I'm taking safer slices from two different series and putting them into a new composite. Montra's own factory makes it. So a composite went in at the start, and a new composite came out."

Don't click the link in the message. It points to the real explorer, and this composite only exists on your machine.

## 6. It's live (2:06 to 2:30)

Switch to the live proof page. Point at Owed and Held. Show the explorer tab for two seconds, then the terminal with `npm run verify`.

"And this is the real one, live on Elysium. My browser is asking the chain what Prism owes and what it holds, and they match. It's a small amount, because this is new. The code on chain is the same code as in the repo, and nobody has a key that can pause it or change it. That includes me."

## 7. Close (2:30 to 2:45)

Go back to the home page.

"It hasn't been audited, so start small. Prism. Split a basket by risk. You can try it at useprism-app dot vercel dot app."

## If something goes wrong

- Don't refresh the page on the test copy. It switches you to a different test wallet with no BEDROCK in it. If that happens, sign out and choose Test wallet again.
- "No offers yet" in the Borrow tab means the $8 series isn't selected, or the test copy was restarted. Restart both terminals, then sign out and connect again.
- The BEDROCK price is live, so it will move. If it's far from ten dollars on the day, change the first line.
- To start again with a clean wallet, stop both terminals and repeat the setup.

## Recording tips

- Record each scene as its own clip. It's easier to redo your voice than the clicks.
- Rest the cursor for half a second on every number you say.
- Cut on the success message and skip the waiting.
