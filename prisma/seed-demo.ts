import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { DEMO_USER_ID } from "../src/lib/demo";

/**
 * Fills the demo's own tables with a believable ledger: a few people, orders
 * at every stage, two cooks, and money part-collected. Running it again wipes
 * and rebuilds that data, which is what the in-app reset does — the real
 * ledger is never opened by this file.
 */

const DAY = 24 * 60 * 60 * 1000;
const ago = (days: number) => new Date(Date.now() - days * DAY);

export async function seedDemo(demoUrl: string, password: string, name = "Demo") {
  const db = new PrismaClient({ datasourceUrl: demoUrl });

  try {
    // Wipe in dependency order; these tables only ever hold demo data.
    await db.artPayment.deleteMany();
    await db.artOrderItem.deleteMany();
    await db.artOrder.deleteMany();
    await db.artPiece.deleteMany();
    await db.trackerPayment.deleteMany();
    await db.trackerOrderItem.deleteMany();
    await db.trackerOrder.deleteMany();
    await db.trackerBuy.deleteMany();
    await db.tracker.deleteMany();
    await db.payment.deleteMany();
    await db.orderItem.deleteMany();
    await db.order.deleteMany();
    await db.batchCost.deleteMany();
    await db.batchAllocation.deleteMany();
    await db.batchYield.deleteMany();
    await db.batch.deleteMany();
    await db.customer.deleteMany();
    await db.product.deleteMany();
    await db.variety.deleteMany();
    await db.user.deleteMany();
    await db.mailRecipient.deleteMany();

    await db.user.create({
      data: {
        id: DEMO_USER_ID,
        email: "demo@local",
        name,
        passwordHash: await bcrypt.hash(password, 12),
        isDemo: true,
      },
    });

    const [napaVariety, cucumberVariety, radishVariety] = await Promise.all(
      ["Napa cabbage kimchi", "Cucumber kimchi (oi sobagi)", "Radish kimchi (kkakdugi)"].map(
        (name) => db.variety.create({ data: { name } }),
      ),
    );

    const products = await Promise.all(
      [
        { name: "Napa cabbage kimchi — 32 oz", unitPrice: 2500, jarWeightOz: 32, varietyId: napaVariety.id },
        { name: "Napa cabbage kimchi — 16 oz", unitPrice: 1500, jarWeightOz: 16, varietyId: napaVariety.id },
        { name: "Napa cabbage kimchi — 300 mL sample (11 oz)", unitPrice: 0, jarWeightOz: 11, varietyId: napaVariety.id },
        { name: "Cucumber kimchi (oi sobagi) — 16 oz", unitPrice: 1600, jarWeightOz: 16, varietyId: cucumberVariety.id },
        { name: "Radish kimchi (kkakdugi) — 16 oz", unitPrice: 1600, jarWeightOz: 16, varietyId: radishVariety.id },
      ].map((p) => db.product.create({ data: { ...p, unitLabel: "jar" } })),
    );
    const [napa32, napa16, , cucumber, radish] = products;

    const people = await Promise.all(
      [
        { name: "Grace Kim", phone: "(555) 010-4417" },
        { name: "Dae Park", phone: "(555) 010-9902" },
        { name: "Mina Cho", phone: "(555) 010-2238" },
        { name: "Tomas Reyes", phone: "(555) 010-7781" },
        { name: "Yuki Tanaka", phone: null },
      ].map((c) => db.customer.create({ data: c })),
    );
    const [grace, dae, mina, tomas, yuki] = people;

    // An older cook, fully packed and mostly handed out.
    const october = await db.batch.create({
      data: {
        code: "B-261018-1",
        label: "October napa",
        madeOn: ago(15),
        readyOn: ago(12),
        notes: "Salted overnight. Good crunch.",
        createdById: DEMO_USER_ID,
        yields: {
          create: [{ varietyId: napaVariety.id, name: napaVariety.name, weightOz: 38 * 16 }],
        },
        costs: {
          create: [
            { label: "Ingredients", amount: 6200 },
            { label: "Jars & packaging", amount: 1400 },
          ],
        },
      },
    });

    // A recent cook, packed, partly spoken for.
    const november = await db.batch.create({
      data: {
        code: "B-261030-1",
        label: "Cucumber and radish",
        madeOn: ago(3),
        createdById: DEMO_USER_ID,
        yields: {
          create: [
            { varietyId: cucumberVariety.id, name: cucumberVariety.name, weightOz: 12 * 16 },
            { varietyId: radishVariety.id, name: radishVariety.name, weightOz: 8 * 16 },
          ],
        },
        costs: { create: [{ label: "Ingredients", amount: 4100 }] },
      },
    });

    // Delivered and paid in full.
    await db.order.create({
      data: {
        customerId: grace.id,
        createdById: DEMO_USER_ID,
        status: "DELIVERED",
        orderedAt: ago(14),
        deliveredAt: ago(11),
        items: {
          create: [
            { productId: napa32.id, batchId: october.id, name: napa32.name, quantity: 2, unitPrice: 2500, varietyId: napaVariety.id, jarWeightOz: 32 },
          ],
        },
        payments: {
          create: {
            customerId: grace.id,
            amount: 5000,
            method: "CASH",
            paidAt: ago(11),
            recordedById: DEMO_USER_ID,
          },
        },
      },
    });

    // Delivered, still owes — the receivable the dashboard chases.
    await db.order.create({
      data: {
        customerId: dae.id,
        createdById: DEMO_USER_ID,
        status: "DELIVERED",
        orderedAt: ago(13),
        deliveredAt: ago(10),
        items: {
          create: [
            { productId: napa16.id, batchId: october.id, name: napa16.name, quantity: 3, unitPrice: 1500, varietyId: napaVariety.id, jarWeightOz: 16 },
          ],
        },
      },
    });

    // Part-paid and delivered: some cash still at the door.
    await db.order.create({
      data: {
        customerId: mina.id,
        createdById: DEMO_USER_ID,
        status: "DELIVERED",
        orderedAt: ago(9),
        deliveredAt: ago(7),
        items: {
          create: [
            { productId: napa16.id, batchId: october.id, name: napa16.name, quantity: 4, unitPrice: 1500, varietyId: napaVariety.id, jarWeightOz: 16 },
          ],
        },
        payments: {
          create: {
            customerId: mina.id,
            amount: 3000,
            method: "BANK_TRANSFER",
            paidAt: ago(7),
            recordedById: DEMO_USER_ID,
          },
        },
      },
    });

    // Prepaid, not yet delivered — kimchi owed.
    await db.order.create({
      data: {
        customerId: tomas.id,
        createdById: DEMO_USER_ID,
        status: "PENDING",
        orderedAt: ago(4),
        items: {
          create: [
            { productId: cucumber.id, batchId: november.id, name: cucumber.name, quantity: 3, unitPrice: 1600, varietyId: cucumberVariety.id, jarWeightOz: 16 },
          ],
        },
        payments: {
          create: {
            customerId: tomas.id,
            amount: 4800,
            method: "CHEQUE",
            paidAt: ago(4),
            note: "Paid up front",
            recordedById: DEMO_USER_ID,
          },
        },
      },
    });

    // Ordered, nothing set aside yet — this is what makes "short" non-zero.
    await db.order.create({
      data: {
        customerId: yuki.id,
        createdById: DEMO_USER_ID,
        status: "PENDING",
        orderedAt: ago(1),
        items: {
          create: [
            { productId: napa32.id, name: napa32.name, quantity: 4, unitPrice: 2500, varietyId: napaVariety.id, jarWeightOz: 32 },
            { productId: radish.id, name: radish.name, quantity: 2, unitPrice: 1600, varietyId: radishVariety.id, jarWeightOz: 16 },
          ],
        },
      },
    });

    // A promised sample that has not been handed over: it shows on the
    // delivery run beside the orders, and counts in no report until it goes.
    await db.batchAllocation.create({
      data: {
        batchId: november.id,
        productId: cucumber.id,
        name: cucumber.name,
        quantity: 2,
        varietyId: cucumberVariety.id,
        jarWeightOz: 16,
        kind: "DONATED",
        customerId: mina.id,
        note: "Samples to try",
        wentOutOn: null,
      },
    });

    // One already given away, so both states are on show.
    await db.batchAllocation.create({
      data: {
        batchId: october.id,
        productId: napa16.id,
        name: napa16.name,
        quantity: 1,
        varietyId: napaVariety.id,
        jarWeightOz: 16,
        kind: "KEPT",
        note: "Ours for the week",
        wentOutOn: ago(9),
      },
    });

    // The other side of the business: trackers bought in US dollars and sold
    // here in TT dollars. One lot bought in, some of it sold.
    const wired = await db.tracker.create({
      data: {
        name: "GPS tracker — wired",
        description: "4G, waterproof, hard-wired",
        markupPct: 30,
      },
    });
    const magnetic = await db.tracker.create({
      data: { name: "GPS tracker — magnetic", description: "Battery, 90-day standby", markupPct: 35 },
    });

    // One supplier order with two devices on it, plus the charges that came
    // with the order rather than with any one device.
    //
    // US$250 of wired + US$200 of magnetic = US$450, then US$45 freight and
    // US$22.50 tax makes US$517.50, which at 6.80 is TT$3,519, and TT$150 of
    // duty brings it to TT$3,669. Shared by what each line is worth, that is
    // TT$203.83 a wired unit and TT$326.13 a magnetic one.
    const firstOrder = await db.trackerBuy.create({
      data: {
        shippingUsd: 4500,
        taxUsd: 2250,
        dutyTtd: 15000,
        rate: 68000,
        boughtOn: ago(21),
        reference: "INV-4417",
        lines: {
          create: [
            { trackerId: wired.id, quantity: 10, unitCostUsd: 2500 },
            { trackerId: magnetic.id, quantity: 5, unitCostUsd: 4000 },
          ],
        },
      },
    });

    // A second order where the card was charged US$3 more than the parts add
    // up to — a handling fee nobody itemised. Recorded as what it was.
    await db.trackerBuy.create({
      data: {
        shippingUsd: 3000,
        taxUsd: 0,
        dutyTtd: 12000,
        invoiceTotalUsd: 22500,
        rate: 68500,
        boughtOn: ago(10),
        reference: "INV-4482",
        notes: "Vendor added a handling fee on the card",
        lines: { create: [{ trackerId: magnetic.id, quantity: 6, unitCostUsd: 3200 }] },
      },
    });

    // Sold, delivered and paid: this is the profit the hub counts as earned.
    await db.trackerOrder.create({
      data: {
        customerId: dae.id,
        createdById: DEMO_USER_ID,
        status: "DELIVERED",
        orderedAt: ago(14),
        deliveredAt: ago(12),
        items: {
          create: [
            {
              trackerId: wired.id,
              buyId: firstOrder.id,
              name: wired.name,
              quantity: 2,
              unitPriceTtd: 26498,
              unitCostTtd: 20383,
            },
          ],
        },
        payments: {
          create: {
            customerId: dae.id,
            amount: 52996,
            method: "CASH",
            paidAt: ago(12),
            recordedById: DEMO_USER_ID,
          },
        },
      },
    });

    // Handed over, still owing — the receivable on the tracker side.
    await db.trackerOrder.create({
      data: {
        customerId: grace.id,
        createdById: DEMO_USER_ID,
        status: "DELIVERED",
        orderedAt: ago(6),
        deliveredAt: ago(4),
        items: {
          create: [
            {
              trackerId: wired.id,
              buyId: firstOrder.id,
              name: wired.name,
              quantity: 1,
              unitPriceTtd: 26498,
              unitCostTtd: 20383,
            },
          ],
        },
      },
    });

    // Ordered, not yet handed over.
    await db.trackerOrder.create({
      data: {
        customerId: yuki.id,
        createdById: DEMO_USER_ID,
        status: "PENDING",
        orderedAt: ago(2),
        items: {
          create: [
            {
              trackerId: magnetic.id,
              name: magnetic.name,
              quantity: 1,
              unitPriceTtd: 37379,
              unitCostTtd: 27688,
            },
          ],
        },
      },
    });

    // The third area: painted to order. Nothing is stock, every price is
    // settled on the piece, and one of these the client brought themselves.
    const bottle = await db.artPiece.create({
      data: {
        name: "Painted bottle",
        description: "Wine bottles, acrylic and varnish",
        usualPriceTtd: 25000,
        usualMaterialsTtd: 3000,
      },
    });
    const bag = await db.artPiece.create({
      data: {
        name: "Painted bag",
        description: "Canvas totes",
        usualPriceTtd: 18000,
        usualMaterialsTtd: 4500,
      },
    });
    await db.artPiece.create({
      data: {
        name: "Painted stone",
        description: "River stones, sealed for outdoors",
        usualPriceTtd: 8000,
        usualMaterialsTtd: 0,
      },
    });

    // Finished and paid for: TT$250 for a bottle that cost TT$30.
    await db.artOrder.create({
      data: {
        customerId: mina.id,
        createdById: DEMO_USER_ID,
        status: "DELIVERED",
        orderedAt: ago(20),
        deliveredAt: ago(13),
        items: {
          create: [
            {
              pieceId: bottle.id,
              name: bottle.name,
              detail: "Blue bottle with hibiscus",
              quantity: 1,
              unitPriceTtd: 25000,
              materialsTtd: 3000,
            },
          ],
        },
        payments: {
          create: {
            customerId: mina.id,
            amount: 25000,
            method: "CASH",
            paidAt: ago(13),
            recordedById: DEMO_USER_ID,
          },
        },
      },
    });

    // The client brought her own bag, so there was nothing to buy: the whole
    // TT$180 is profit.
    await db.artOrder.create({
      data: {
        customerId: grace.id,
        createdById: DEMO_USER_ID,
        status: "PENDING",
        orderedAt: ago(5),
        dueAt: ago(-9),
        notes: "She dropped the bag off herself",
        items: {
          create: [
            {
              pieceId: bag.id,
              name: bag.name,
              detail: "Her own tote, initials and sunflowers",
              quantity: 1,
              unitPriceTtd: 18000,
              materialsTtd: 0,
              clientSupplied: true,
            },
          ],
        },
        payments: {
          create: {
            customerId: grace.id,
            amount: 9000,
            method: "BANK_TRANSFER",
            paidAt: ago(5),
            note: "Half up front",
            recordedById: DEMO_USER_ID,
          },
        },
      },
    });

    // So the address list is not empty the first time the demo is opened.
    await db.mailRecipient.create({
      data: { name: "Jane (kitchen)", address: "jane@example.com" },
    });

    return { products: products.length, people: people.length };
  } finally {
    await db.$disconnect();
  }
}
