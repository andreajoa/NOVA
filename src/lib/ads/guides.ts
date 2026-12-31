export const base = "https://www.novvideos.online";
export const hub = "/guides/meta-ads";
export const guides = [
  {
    slug: "united-states", country: "United States", locale: "en-US",
    title: "Facebook ad budget per day for US Shopify stores",
    question: "How much should a US Shopify store spend on Facebook ads per day?",
    answer: "Divide the amount you can afford to test by the number of days. For a US$350 weekly test, that gives you US$50 per day. Check how many orders would cover that spend before launching.",
    sections: [
      ["cost-per-order", "What is the most I can pay for one order?", "Start with revenue after discounts, excluding sales tax. A US$70 order with US$28 in product costs, US$8 in fulfilment and US$4 in fees leaves US$30 for advertising before overhead. To keep US$10 per order for overhead and profit, aim for a cost per purchase of US$20 or less."],
      ["orders-needed", "How many purchases would cover a US$350 test?", "At US$30 contribution per order, 11 orders cover US$330 and 12 cover US$360. You need at least 12 to cover the ads and 18 to meet the US$20 target. Count paid orders once and check refunds before drawing conclusions."],
      ["product-testing", "Should I split the budget across five products?", "For a first test, choose one product with reliable stock and compare two openings for the same offer. Record spend and purchases by ad. A variation with very little delivery still needs evidence, even if it has no purchases."]
    ]
  },
  {
    slug: "canada", country: "Canada", locale: "en-CA",
    title: "Track Shopify sales from Facebook ads in Canadian dollars",
    question: "How do I track Shopify sales in CAD when my Meta ads are billed in USD?",
    answer: "Group paid Shopify orders by currency and match them to the ad clicks you can identify. Convert spend to CAD using a documented rate for the reporting period before dividing sales by spend.",
    sections: [
      ["storefront-link", "How do I test a Canadian storefront link?", "Open the destination through an ad preview. Follow the country selector through to the Canadian product page and check that the click identifier survives any redirect. Confirm the price is in CAD and delivery is available to the test postal code."],
      ["order-matching", "How does NOVA match an order to an ad?", "NOVA uses a nova_id parameter on the landing URL. With Shopify order access, import paid orders and check the first and last visits for a match. Keep unmatched orders separate. A customer who returns on another device may have no matching identifier."],
      ["currency-conversion", "What if I spent US$200 and sold C$810?", "At an illustrative rate of C$1.35 per US dollar, spend is C$270 and return on ad spend is 3.0×. NOVA keeps currencies separate. Do this conversion in your report and record the rate you used. Exclude any USD orders until you convert them too."]
    ]
  },
  {
    slug: "australia", country: "Australia", locale: "en-AU",
    title: "Facebook ad strategy for Australian ecommerce delivery zones",
    question: "How do I test free shipping in Facebook ads for an Australian online store?",
    answer: "Calculate how much each delivery zone leaves for ads. If shipping costs vary across Australia, test a postcode-specific offer and show the eligibility rule before checkout.",
    sections: [
      ["shipping-margin", "Can the same offer work in Sydney and regional Australia?", "Suppose a basket leaves A$42 before delivery and advertising. A Sydney shipment costing A$9 leaves A$33. A regional shipment costing A$21 leaves A$21. At A$25 per purchase, one order contributes A$8 and the other loses A$4 before overhead."],
      ["video-offer", "What should the product video show?", "Open with the item in use, then show the qualifying bundle and the delivery condition together. For a hypothetical Sydney offer, try “Free delivery on orders over A$90 in eligible Sydney postcodes”. Link to a postcode checker with the same terms."],
      ["compare-delivery", "How do I compare the offers?", "Keep the product, audience and dates consistent. Compare contribution after delivery and ad spend per paid order. Check a postcode inside and outside the offer on mobile. If the campaign covers all Australia, make the geographic limit visible in the ad itself."]
    ]
  },
  {
    slug: "united-kingdom", country: "United Kingdom", locale: "en-GB",
    title: "Calculate break-even ROAS for UK Meta ads after returns",
    question: "How do I calculate break-even ROAS for UK Facebook ads after returns?",
    answer: "Divide net sales by the contribution left before advertising. Use the same sales basis for actual and break-even return on ad spend (ROAS). Include the costs of handling returns.",
    sections: [
      ["net-sales", "Which figures should I take from my shop?", "Choose a group of UK orders whose returns window has closed. Start with sales after discounts, exclude VAT where applicable and subtract refunds once. Deduct the cost of goods kept by customers, packaging, postage, payment fees and unrecovered return costs."],
      ["break-even", "What does a 2.5× break-even ROAS mean?", "If net sales are £1,000 and variable costs total £600, £400 remains for ads. Dividing £1,000 by £400 gives 2.5×. At £320 spend, actual ROAS is 3.125× and £80 remains before fixed costs. If contribution is zero or negative, no positive ad spend breaks even."],
      ["attribution", "Why does Ads Manager show a different result?", "Compare the purchase value sent at checkout with the amount retained after refunds. Check the attribution window and order dates. Keep Meta’s attributed purchases in a separate column from matched shop orders to avoid counting the same sale twice."]
    ]
  },
  {
    slug: "new-zealand", country: "New Zealand", locale: "en-NZ",
    title: "Instagram ads for small businesses in New Zealand",
    question: "How can a small business in New Zealand test Instagram Reels ads on NZ$140?",
    answer: "For a seven-day test, plan NZ$20 a day around one local offer and one measurable action. A Wellington workshop could track paid bookings and keep enquiries separate.",
    sections: [
      ["reel-opening", "What should I film for a local Reel?", "For a pottery class, show the finished cup first. Cut to the wheel, then show the suburb, session date, price in NZD and a booking prompt. For the second version start with hands shaping the clay. Keep the rest of the offer identical."],
      ["booking-page", "Where should the booking link go?", "Send visitors to the specific Wellington session. Check the local start time, remaining places and mobile payment flow. Keep the campaign dates aligned with the booking deadline and pause the offer when places run out."],
      ["paid-bookings", "Did the test pay for itself?", "If each booking contributes NZ$35 after variable costs, four paid bookings cover NZ$140 of advertising. Seven messages and two paid bookings leave NZ$70 uncovered. Reconcile bookings with payments before repeating the test."]
    ]
  }
];
