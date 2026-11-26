import type { Firestore, DocumentReference, DocumentData } from "firebase-admin/firestore";

const menu = {
  Cervezas: ["Imperial", "Imperial Light", "Silver", "Pilsen", "Corona", "Sol", "Heineken", "Heineken Light", "Smirnoff", "Modelo", "Cuba Libre"],
  Licores: ["Cacique", "Flor de Caña", "Buchanan's", "Bacardí", "Tequila", "Ron"],
  Refrescos: ["Coca Cola", "Fanta Naranja", "Fanta Colita", "Fanta Uva", "Fuze Tea", "Jugos"],
  Comidas: ["Chifrijo", "Olla de carne", "Ceviche", "Frijoles con pellejo", "Frijoles blancos con pollo", "Frijoles blancos con cerdo", "Garbanzos"],
};

export async function seedCatalog(db: Firestore) {
  const entries: [DocumentReference, DocumentData][] = [
    [db.doc("settings/app"), { barName: "William's Bar", hourlyRate: 1800, cutoffTime: "00:00", timeZone: "America/Costa_Rica" }],
  ];

  for (const [category, names] of Object.entries(menu)) {
    for (const name of names) {
      const id = name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/'/g, "").replace(/ /g, "-");
      const beer = category === "Cervezas";
      const food = category === "Comidas";
      const liquor = category === "Licores";
      const portion = liquor
        ? { stockUnit: "ml", bottleMl: 1000, smallMl: null, largeMl: null, smallPrice: 1500, largePrice: 2000 }
        : { stockUnit: "unit", unitsPerBox: food ? 1 : 24, price: beer ? 1300 : food ? 2000 : 1000 };
      entries.push([db.doc("products/" + id), { name, category, stock: 0, active: true, ...portion }]);
      entries.push([db.doc("productCosts/" + id), { basis: liquor ? "bottle" : food ? "unit" : "box", cost: beer ? 20000 : null }]);
    }
  }

  return db.runTransaction(async tx => {
    const existing = await tx.getAll(...entries.map(([ref]) => ref));
    let created = 0;
    for (const [i, snapshot] of existing.entries()) {
      if (snapshot.exists) continue;
      const [ref, data] = entries[i]!;
      tx.create(ref, data);
      created++;
    }
    return created;
  });
}
