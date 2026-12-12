/**
 * The Pebblebee range, as their own site states it.
 *
 * Here so that adding a device you stock does not mean retyping a spec sheet:
 * pick it from the list and the name, picture, blurb and specifications come
 * with it, all of them editable afterwards. The figures are quoted from
 * pebblebee.com rather than remembered, and nothing is filled in where the
 * site does not say.
 *
 * The pictures are served from the vendor's own CDN, so a sheet needs to be
 * online to show them, and they stay their pictures. Worth being an
 * authorised reseller before putting them on something you hand out.
 */

export type CatalogueItem = {
  /** The vendor's own slug — stable, and what dedupes a second import. */
  handle: string;
  name: string;
  blurb: string;
  /** US cents, as listed on their site. A starting point for your own price. */
  listPriceUsd: number;
  imageUrl: string;
  vendorUrl: string;
  /** `Label: value` a line, the same shape the app stores. */
  specs: string;
};

export const PEBBLEBEE: CatalogueItem[] = [
  {
    handle: "clip-5",
    name: "Clip 5",
    blurb:
      "Clip it to keys or a bag. Rechargeable, loud, and findable on either phone network.",
    listPriceUsd: 3499,
    imageUrl:
      "https://cdn.shopify.com/s/files/1/0066/1474/5152/files/ClipGen5ShopifyProductImage-Hero_1d2c84ca-835b-4181-97bf-e669130fcf10.png?v=1788861640",
    vendorUrl: "https://pebblebee.com/products/clip-5",
    specs:
      "Works with: Apple Find My or Google Find Hub\nBattery: Rechargeable, up to 12 months a charge\nBluetooth range: Up to 500 ft (150 m)\nWater resistance: IPX6\nSize: 1.77 x 1.49 x 0.37 in (45 x 38 x 9.5 mm)\nWeight: 0.35 oz (10 g)\nAttaches by: Clip-on, for keys and bags\nWarranty: 2 years",
  },
  {
    handle: "card-5",
    name: "Card 5",
    blurb:
      "Credit-card thin, for a wallet or passport holder. The longest battery of the range.",
    listPriceUsd: 3999,
    imageUrl:
      "https://cdn.shopify.com/s/files/1/0066/1474/5152/files/CardGen5ShopifyProductImage-Hero.png?v=1762377744",
    vendorUrl: "https://pebblebee.com/products/card-5",
    specs:
      "Works with: Apple Find My or Google Find Hub\nBattery: Wireless rechargeable, up to 18 months a charge\nBluetooth range: Up to 500 ft\nWater resistance: IP68\nSize: 2.12 x 3.35 x 0.07 in (54 x 85 x 1.74 mm)\nWeight: 0.5 oz (15 g)\nAttaches by: Slips into a wallet or passport holder\nWarranty: 2 years",
  },
  {
    handle: "loc8",
    name: "LÔC8",
    blurb:
      "A pin that embeds inside tubing — golf clubs, bicycles, equipment. Battery lasts years.",
    listPriceUsd: 2999,
    imageUrl:
      "https://cdn.shopify.com/s/files/1/0066/1474/5152/files/LOC8_Shopify_Product_Image_-_Hero_228045e3-fb23-4745-abe1-8f449771edb6.png?v=1788858541",
    vendorUrl: "https://pebblebee.com/products/loc8",
    specs:
      "Works with: Apple Find My or Google Find Hub\nBattery: Replaceable, up to 3 years a battery. No charging\nBluetooth range: Up to 500 ft (152 m)\nWater resistance: Built for protected installs, not direct water\nSize: 6 cm tall x 1.4 cm across (2.36 x 0.55 in)\nWeight: 3.73 oz (106 g)\nAttaches by: Embeds inside tubing: golf clubs, bikes, gear\nWarranty: 2 years",
  },
  {
    handle: "halo",
    name: "Halo",
    blurb:
      "A personal safety alarm first: a 130 dB siren and bright LEDs, and it finds your things too.",
    listPriceUsd: 3299,
    imageUrl:
      "https://cdn.shopify.com/s/files/1/0066/1474/5152/files/Halo_Shopify_Product_Image_-_Hero_82441687-009f-4ea7-8529-b1ada0229f46.png?v=1788858768",
    vendorUrl: "https://pebblebee.com/products/halo",
    specs:
      "Works with: Apple Find My or Google Find Hub\nBattery: Rechargeable, up to 12 months a charge\nBluetooth range: Up to 500 ft (150 m)\nWater resistance: IP66\nSize: 1.1 x 2.7 x 0.7 in (28 x 69 x 18 mm)\nWeight: 1.0 oz (28 g)\nAttaches by: Carry as a personal safety alarm\nSiren: 130 dB continuous, with bright LEDs\nWarranty: 2 years",
  },
  {
    handle: "collar-id",
    name: "Collar ID",
    blurb:
      "A QR tag for a pet collar. Whoever finds them scans it and reaches you. No battery at all.",
    listPriceUsd: 1495,
    imageUrl:
      "https://cdn.shopify.com/s/files/1/0066/1474/5152/files/Link_Collar_ID_Shopify_Product_Image_-_Hero_d06248b1-74ea-4c7f-8358-a2c0d82b6211.jpg?v=1788858695",
    vendorUrl: "https://pebblebee.com/products/collar-id",
    specs:
      "Works with: Any phone camera — no app needed\nBattery: None. Nothing to charge\nWater resistance: Waterproof silicone\nAttaches by: Metal carabiner onto a pet collar\nHow it works: A finder scans the QR code and reaches you",
  },
  {
    handle: "link-bag-tags",
    name: "Link Bag Tags 5-Pack",
    blurb: "QR tags for bags and cases, five to a pack. No battery at all.",
    listPriceUsd: 1299,
    imageUrl:
      "https://cdn.shopify.com/s/files/1/0066/1474/5152/files/Link_Collar_ID_Shopify_Product_Image_-_Hero_bfa06c79-22fa-4337-a54d-dba4a60cb4fb.jpg?v=1788858620",
    vendorUrl: "https://pebblebee.com/products/link-bag-tags",
    specs:
      "Works with: Any phone camera — no app needed\nBattery: None. Nothing to charge\nAttaches by: Loops onto a bag or case\nHow it works: A finder scans the QR code and reaches you",
  },
  {
    handle: "link-labels",
    name: "Link Labels",
    blurb:
      "Stick-on QR labels for anything you lend out or leave behind. No battery at all.",
    listPriceUsd: 899,
    imageUrl:
      "https://cdn.shopify.com/s/files/1/0066/1474/5152/files/LinkShopifyProductImage-Hero.jpg?v=1756450136",
    vendorUrl: "https://pebblebee.com/products/link-labels",
    specs:
      "Works with: Any phone camera — no app needed\nBattery: None. Nothing to charge\nWater resistance: Yes\nSize: 1 inch (25 mm) across\nAttaches by: Sticks on\nWarranty: 1 year",
  },
];
