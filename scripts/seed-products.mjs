// Adds sample products to Firestore for a seller account, for demos and testing.
//
// Usage (from the project root, with .env.local filled in):
//   node scripts/seed-products.mjs seller@example.com "seller-password"
//
// The script signs in as that seller, so the products pass the Firestore rules (sellerId = the seller's uid).
import { readFileSync } from "node:fs";
import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { addDoc, collection, doc, getDoc, getFirestore, serverTimestamp } from "firebase/firestore";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((line) => line.includes("=") && !line.trim().startsWith("#"))
    .map((line) => [line.slice(0, line.indexOf("=")).trim(), line.slice(line.indexOf("=") + 1).trim()])
);

const [email, password] = process.argv.slice(2);
if (!email || !password) {
  console.error('Usage: node scripts/seed-products.mjs seller@example.com "seller-password"');
  process.exit(1);
}

// Categories must match src/constants/productCategories.js.
const SAMPLES = [
  ["Matte Stoneware Dripper", "Tableware", 185000, 42, "Hand-thrown pour-over dripper with a matte glaze."],
  ["Speckled Dinner Plate Set", "Tableware", 395000, 14, "Set of four speckled stoneware dinner plates."],
  ["Handmade Ceramic Mug", "Tableware", 85000, 30, "350 ml mug with a comfortable wide handle."],
  ["Teak Serving Board", "Tableware", 210000, 9, "Solid teak board for bread, cheese and fruit."],
  ["Cast Brass Sculptural Lamp", "Home & Living", 1250000, 8, "Solid brass table lamp with a linen shade."],
  ["Rattan Storage Basket", "Home & Living", 175000, 25, "Woven rattan basket with handles, 35 cm wide."],
  ["Scented Soy Candle", "Home & Living", 95000, 50, "Pandan and vanilla soy candle, 40 hours burn time."],
  ["Walnut Monitor Riser", "Workspace", 720000, 53, "Walnut riser that lifts your screen to eye level."],
  ["Leather Desk Mat", "Workspace", 340000, 18, "Vegetable-tanned leather desk mat, 80 × 40 cm."],
  ["Bamboo Pen Holder", "Workspace", 65000, 6, "Minimal bamboo organiser for pens and tools."],
  ["Organic Linen Overshirt", "Apparel", 465000, 3, "Relaxed-fit overshirt in washed organic linen."],
  ["Batik Cotton Shirt", "Apparel", 289000, 22, "Short-sleeve shirt in hand-stamped batik cotton."],
  ["Canvas Tote Bag", "Apparel", 120000, 40, "Heavy canvas tote with an inner pocket."],
  ["Hand-thrown Ceramic Vase", "Objects", 340000, 19, "Tall vase with a reactive glaze. Each one is unique."],
  ["Brass Incense Holder", "Objects", 110000, 12, "Small brass holder for incense sticks."],
  ["Wooden Puzzle Box", "Objects", 150000, 7, "Teak puzzle box with a hidden compartment."],
  ["Waffle Cotton Bath Towel", "Textiles", 129000, 26, "Quick-drying waffle-weave cotton towel."],
  ["Tenun Throw Blanket", "Textiles", 560000, 5, "Handwoven tenun throw from Nusa Tenggara."],
  ["Linen Napkin Set", "Textiles", 145000, 33, "Set of four stonewashed linen napkins."],
  ["Indigo Cushion Cover", "Textiles", 99000, 15, "Natural indigo-dyed cotton cushion cover, 45 cm."],
];

const app = initializeApp({
  apiKey: env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.NEXT_PUBLIC_FIREBASE_APP_ID,
});
const auth = getAuth(app);
const db = getFirestore(app);

const { user } = await signInWithEmailAndPassword(auth, email, password);
const profile = await getDoc(doc(db, "users", user.uid));
if (profile.data()?.role !== "seller") {
  console.error(`${email} is not a seller account. Register a seller in the app first.`);
  process.exit(1);
}

for (const [name, category, price, stock, description] of SAMPLES) {
  await addDoc(collection(db, "products"), {
    sellerId: user.uid,
    name,
    category,
    price,
    stock,
    description,
    imageUrl: `https://picsum.photos/seed/${encodeURIComponent(name)}/600/600`,
    createdAt: serverTimestamp(),
  });
  console.log(`Added ${name}`);
}

await signOut(auth);
console.log(`Done: ${SAMPLES.length} products added for ${email}.`);
process.exit(0);
