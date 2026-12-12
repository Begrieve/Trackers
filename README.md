# Kimchi Ledger

A private, password-protected tracker for a home kimchi distribution: who ordered,
who paid, who still owes you, who prepaid and is owed product, and how much cash
you should have in hand once everything is delivered.

Built to be used from a phone. Two accounts (you and your wife) share one ledger.

## What it answers

The dashboard is built around five questions:

| Question | Where it shows up |
| --- | --- |
| Who ordered? | **Orders** — every order, filterable |
| Who paid? | **Settled** filter, and the green "paid" state on each order |
| Who ordered but hasn't paid? | **Delivered, unpaid** — your receivables |
| Who prepaid and is owed kimchi? | **Prepaid — you owe kimchi**, with jars still to deliver |
| How much cash will I collect on delivery? | **Owed on delivery**, plus **Cash to collect** for everything owed |

The dashboard also carries a **Jars and batches** panel: on hand, spare, promised and
short at a glance, the code and date of the last cook, any batch still waiting on its
jar count, and the products worth acting on. Each figure links to the page that acts on
it — short goes to the delivery run's make-list, promised to the open orders claiming
them.

An order can be partly prepaid: the paid portion counts as product you owe, and the
remainder counts as cash to collect at delivery. Overpayments become customer credit
rather than silently disappearing.

All money is stored in integer cents, so no rounding drift.

## Batches

**Batches** records what you actually made — the **weight** of each kimchi, the date,
and notes. Jars are filled from that weight when you assign orders, which is the way
round it actually happens: you cook a quantity of kimchi, then decide what goes into
16 oz, 32 oz or sample jars as orders come in.

A 16 oz jar holds about a pound, so a 38 lb cook is 38 small jars, or 19 large ones,
or any mix. The app shows those equivalents rather than making you choose up front —
and a jar size added later draws from cooks already recorded, with nothing to restate.

**A kimchi can carry as many sizes as you want**, and they need not be round numbers:
a 300 mL sample jar holds about 11 oz, and 19 lb spare is 19 × 16 oz, 9 × 32 oz, or
27 × 11 oz. A size priced at **0** is a giveaway size — it shows on the shelf and in
*Keep or give away*, and what leaves that way is reported as cost with no sale against
it rather than quietly denting the margin.

Weights are typed in pounds, since that is how a cook is weighed, but a unit spelled
out is honoured: **11 oz** and **2 lb 4 oz** both work, which is easier than a fraction
of a pound for a small sample cook. A jar's size is the other way round — the box is
labelled in ounces, so a bare **11** there means 11 oz.

Weight is stored as whole ounces, for the same reason money is stored as whole cents:
a batch is added to, drawn down and divided repeatedly, and fractions of a pound would
drift. A pound is exactly 16 ounces, so nothing is lost.

Set against your orders, it answers the question a ledger alone can't:

- **On hand** — weight made, minus what left in jars on traced deliveries
- **Spare** — on hand beyond what open orders have claimed, with the jars it would fill
- **Short** — promised beyond what's on hand, so you know how much more to cook

Two rules keep those honest:

- **A delivered jar can never make you short.** It has already left the kitchen, so it
  can reduce what's on hand but never becomes something still to make. Only undelivered
  promises do that.
- **A delivery only draws down a batch when it says which batch it came from.**
  Deliveries from before you started recording batches consume nothing, so recording a
  new batch today doesn't get eaten into by jars handed over last month.

Those unattributed deliveries are counted and reported on the Batches page rather than
hidden, so the gap in the history is visible. To close it, record a batch dated when
you actually made them.

Cancelled orders release their claim on stock.

### Age

Kimchi keeps changing in the jar, so age is shown rather than left to be worked out
from a date. Every batch carries a short pill — `5d`, `6w`, `3mo` — beside its code,
and spells it out underneath: *Made Sep 22, 2026 · 6 weeks old*.

More useful than the batch's own age is **oldest on the shelf**: the age of the oldest
jar of a product you still hold, with the batch it belongs to. An emptied old batch
stops counting, so the figure tracks what's actually in the fridge, and products are
listed oldest-first — that's the order worth selling in. The dashboard carries the
same age under each product.

Nothing here judges whether a jar is still good. It reports age; that call is yours.

### Jars that aren't sold

Not every jar leaves a batch through an order.

The quick way is **Keep or give away a jar**, on the dashboard and the Batches page.
Pick the kimchi, say how many, and save — the batch is chosen for you, oldest stock
first, and a request bigger than one batch is split across several. It tells you
afterwards which batch it came out of, so the traceability is never guesswork. You can
only ask for what is actually on the shelf.

To work from a particular batch instead, **Keep or give away jars** on that batch
records the ones that don't, as **Kept for us**, **Given away**, **Shipped**, or
**Lost**, with a note. Set aside a single jar, or hit **Take the whole batch** to
account for everything it still holds — useful when a whole cook is shipped or gifted.

The batch page then shows where every jar went — to orders, set aside, still here —
and says **Fully accounted for** once nothing is left unexplained.

Two consequences worth knowing:

- **Jars set aside leave the shelf.** They stop counting as spare, and if that leaves
  an open order uncovered, it correctly turns into a shortfall — giving stock away is
  exactly the kind of thing that should tell you to cook again.

- **They cost what they cost.** Reports show the jars set aside and what they cost to
  make, separately from margin. Margin measures what was sold; a jar you gave to your
  mother was never going to be revenue, so folding it into the margin would just make
  the figure lie.

### Promised, but not handed over yet

A sample or a gift is often spoken for before it changes hands. Tick **I still have to
hand these over** when recording it, and the jars come off the shelf straight away —
nothing else can be promised the same kimchi — while the entry waits on the **delivery
run**, beside the orders, with the person, the batch code and a **Mark handed over**
button. It prints on the sheet with them.

Until it goes, it has left in no period at all: reports don't count it, and the
dashboard shows it apart from what has actually gone. Marking it handed over dates it
today, at which point it counts like any other. Untick the box on an entry and it goes
back on the run.

### Coming back to an entry

These get recorded in a hurry — a jar handed over at the door, a tray of samples at a
fair — so none of it has to be right at the time. The dashboard's **Out without money**
panel opens a page listing every entry, newest first, and each one opens for editing:
**who got it**, which day it went, whether it was kept or given or shipped or lost,
how many, and what it was for.

Naming a person is optional, because a jar kept for the household went to nobody. The
box takes a name you type as readily as one you pick: the person you hand a sample to
is often not a customer yet — rather the point of a sample — and a new name is added to
**People** on the spot rather than sending you off to create them first. Either way it
links to the ledger you already keep, so that person's page shows what they were given
alongside what they bought, and deleting them clears the link rather than erasing the
gift.

The day matters for more than the record: a jar is counted in the period it **left**,
not the period its batch was cooked, so a July giveaway from an April cook is July's,
and one not yet handed over is nobody's.
Raising a count is checked against what the batch can still fill, so an edit can't
quietly take out more kimchi than there was.

### Recording the weight afterwards

A cook can be logged before it's weighed. The form runs in the order you actually
learn things — details first, then cost, then the weights last — and the weights are
optional: save the batch on the day it's made, then **Record the weight** once it's on
the scale.

Until the weight is in, the batch is listed with its code but counts as no stock, and
it has no cost per pound — $40 over 22.5 lb is $1.78 a pound, and that figure simply
doesn't exist before the 22.5 is known. The Batches page names any batch still waiting
on its weight, so a cook can't quietly go uncounted.

Nothing is locked in. Details, costs and jar counts on an existing batch can be changed
as often as you like, and the batch keeps its code so anything already traced to it
stays traced.

### Batch codes and tracing a complaint

Every batch gets a short code on the day it's recorded — `B-260907-2` is the second
batch of 7 September 2026. Short enough to write on a jar lid, and it carries the date
on its face.

There are three ways to attach a batch, depending on which end you're working from:

- **From the batch** — its page lists the orders it could fill; tick who gets it and
  attach them all at once. This is the natural flow when a cook comes out of the
  fridge and you're deciding where it goes.
- **From the order** — a **Fill from** picker at the top of Items attributes the whole
  order to one batch.
- **Per line** — each item has its own picker, for an order filled from two cooks.

Only lines whose product the batch actually made are ever attached, so a radish line
can't be attributed to a napa cook.

### Ready to hand over

An undelivered order whose every line names a batch is shown as **Ready · B-260801-1**
— the jars exist and are spoken for, they just haven't been handed over. It is derived,
not stored: attaching a batch is what marks an order ready, so the label can never drift
from what the batches say. The dashboard counts them, and **Orders → Ready to hand over**
lists them.

An order still waiting on a cook that hasn't happened stays plain, and its jars keep
counting as short.

Once set, the batch's page lists everyone who received jars from it, so a complaint
months later traces both ways: from a person to the cook that made their jar, and from
a suspect batch to everyone else who got one.

Editing a batch never changes its code, so anything already traced to it stays traced.

### Cost and profit

A batch can also record what it cost to make — ingredients, jars, whatever you want
to itemise. From that:

- Cost is carried **per ounce**: a $40 cook that made 20 lb costs 12.5 cents an ounce,
  so a 32 oz jar costs exactly twice what a 16 oz jar does. Splitting a batch evenly
  across jars could never say that.
- Across batches, a kimchi's cost per ounce is the **weighted average of every ounce
  ever made**, so a cheaper cook moves the average in proportion to how much it
  produced, not merely because it came later.
- Reports then show **cost of jars sold**, **gross profit**, and **margin**, priced
  from every batch ever recorded — a jar sold today may well have been cooked last
  month.

**Batch spend** (cash out on cooking in the period) is reported separately from
**cost of jars sold** (what the jars you actually sold cost to make). They answer
different questions and rarely match in any given month.

If jars are sold for a product with no batch cost behind it, the report says so and
names the count, rather than quietly reporting those jars as pure profit.

## Deliveries

**Deliveries** is the round sheet. Kimchi here is cooked to demand rather than on a
schedule, so it assumes no delivery day and no cadence — it answers three questions
about right now:

- **Ready to go** — orders whose jars exist, oldest order first so whoever has waited
  longest is served first. Each stop shows the jars with their batch codes, a
  tap-to-call number, and the cash to take at the door (or **Prepaid**, when there's
  nothing to collect). **Mark delivered** closes it out from here.
- **Waiting on a cook** — ordered, but nothing set aside for them yet.
- **Make next** — what the next batch has to contain to cover every open order, with
  jars already made and spare subtracted so it never asks for kimchi that's sitting in
  the fridge.

The page prints cleanly: the header, tab bar, and buttons drop out, leaving the sheet.

## Passing an order on

An order page has **Send this order on**, which hands the order to whatever mail app
the phone or laptop uses, already written:

```
Subject: 🥬 Kimchi order — Grace Kim — 5 jars

🥬 Order for Grace Kim
━━━━━━━━━━━━━━━━━━━━

📅 Ordered Nov 28, 2026
📞 (555) 010-4417

📦 Jars
   2 × Napa cabbage kimchi — 32 oz
   3 × Napa cabbage kimchi — 16 oz

⚖️ That comes to
   7 lb of Napa cabbage kimchi

🍳 Still to make
   1 lb of Napa cabbage kimchi

🧊 Already on the shelf
   6 lb of Napa cabbage kimchi — B-261018-1, made Oct 18, 2026

💵 Money
   $95.00 to collect on delivery.

━━━━━━━━━━━━━━━━━━━━
🔗 Open it in the tracker: https://…/orders/…
```

A mailto body is plain text — there is nowhere in it to put a colour or a weight of
type, whatever the mail app. So the liveliness comes from the characters themselves:
an emoji per section, a rule under the name, and a proper × between a count and a jar.
The emoji carry meaning rather than decoration — ✅ against money means it is settled,
💵 means there is some to collect, ❌ means cancelled, and a covered order reads
*✅ Nothing to make* instead of an empty heading.

The weight is the point. "3 jars" is not an instruction and "32 oz" is not either once
an order mixes sizes; **7 lb of napa** is something someone can act on.

**Still to make** is the order's weight less what is already cooked, and **Already on
the shelf** is what is left in each batch, oldest first, so a request to cook says what
is in the fridge rather than leaving someone to go and look. When an order is covered
it says so outright — *Nothing — it is all made already.*

That subtraction is the delivery run's own, not a second copy of it: open orders are
served oldest first and the spare is carried from one to the next, so two orders are
never both told the same spare pound covers them, and the email can never disagree with
**Make next**. A delivered order drops both sections — nothing is owed and the shelf has
moved on since.

Money reads as one line, whichever of the three states it is in — to collect, part paid,
or paid in full — and a cancelled order asks for nothing.

It is a **draft, not a send**. The app composes the mail and your own mail app sends
it, which means it arrives from your address and a reply comes straight back to you.
Sending it from the server instead would mean paying a mail service and verifying a
domain to be allowed to write to anyone but yourself — a lot of apparatus for an email
you are going to glance at before sending anyway.

Addresses are kept as a list, shown as **Saved addresses** on the panel itself — which
is the only place they are needed, so there is no settings page to go hunting through.
Tap one to send there, tap its × to forget it, and type a new one to be offered the
chance to save it with a name. The one used most recently is offered first, so whoever
you mail most ends up at the front without arranging anything.

The list lives on the server rather than in the browser, so it is the same on the phone
and the laptop and for whoever else signs in.

## Trackers

The other side of the same business: GPS trackers bought from a supplier in **US dollars**
and sold here in **TT dollars**. Kept apart from the kimchi, which is weighed and cooked
and has batches, while sharing the one list of people — a customer is a customer.

### What a unit actually costs

A purchase is **one order placed with the supplier**, with however many devices were on
it. Shipping, the vendor's tax and the duty paid on this side are charges on the order,
not on any one device, so they are recorded once and shared across the lines:

```
Devices — 15 on 2 lines     US$450.00
Shipping                     US$45.00
Tax                          US$22.50
Comes to                    US$517.50
Duty and clearance          TT$150.00
Landed, all in            TT$3,669.00

Which makes each one cost
  10 × GPS tracker — wired       TT$203.83 each · sell at TT$264.98 (30%)
   5 × GPS tracker — magnetic    TT$326.13 each · sell at TT$440.28 (35%)
```

They are shared **by what each line is worth**, so a US$200 line carries more of the
freight than a US$20 one. That is how an accountant would do it, and it keeps a dear
item's margin honest instead of flattering it at a cheap one's expense. Nothing is lost
in the rounding either: the cents left over by division go one each to the largest
remainders, so the lines always add back to the total exactly.

**The mark-up goes on that landed figure, never on the supplier's price.** Put 30% on
the bare US$25 and a good part of the "profit" is only the shipping bill coming back.

### What to sell them for

Every order carries its own price sheet, so when a box arrives you can read the prices
straight off the order that brought it in:

```
What to sell these for
  10 × GPS tracker — wired     · US$25.00 from the supplier
       TT$203.83 landed + 30% = TT$264.98 each
   5 × GPS tracker — magnetic  · US$40.00 from the supplier
       TT$326.13 landed + 35% = TT$440.28 each

  If it all sells   TT$4,851.20 in, TT$1,182.25 profit · 24.4% margin
```

Each line uses its own device's mark-up, not one rate for the order, and the whole line
is shown — what the supplier charged, what it landed at, the mark-up, the price — so the
number at the end is never one you have to take on trust.

*If it all sells* is a forecast, not a result: none of it has been sold. It answers the
question in front of you when the box arrives.

### When the invoice disagrees

Vendors add things — a handling fee, a card charge, something noticed only on the
statement. Rather than leave it off the books or fudge a unit price until the sum
happens to match, there is a box for **what the vendor actually charged**. Leave it
empty and the arithmetic is trusted; put the real total in and the difference is carried
through as a stated adjustment:

```
Comes to                    US$316.00
Extra on the invoice         +US$84.00
Paid in US dollars          US$400.00
```

It works downwards too — a total below the parts is a discount, not an error.

### The rate

Entered per purchase, because that is the rate actually paid, and a number that
multiplies through every figure after it should not move under old stock later. The last
rate used is offered for the next order. Like money, it is stored as an integer — TT
cents per US dollar times 10,000, so 6.80 is 68000 — for the same reason fractions of a
pound are kept out of a batch.

### Selling

The price starts at landed cost plus the mark-up and can be changed on the spot, because a
price is a negotiation. Whatever you set, the margin is shown beside it as you type, so
nobody discounts past cost without seeing it happen.

Mostly you sell from stock. Sometimes you order one in for somebody, and there is no
purchase behind it — the line asks what that one cost you instead, and says so on the order
afterwards.

### A sheet to hand out

**Price cards** print one card a product — picture, name, the price large, and three lines
of why — on a dashed edge to cut along and stand under the things on a table. Someone
walking past reads a price and one reason; the rest is for whoever has stopped and picked
it up.

**Comparison sheet** is that other half: a picture, the blurb, the full specifications and
the price for each, then a side-by-side table comparing them on whatever attributes they
have in common. Out-of-stock devices are left off by default — no sense advertising what
you cannot hand over — with a link to include them when you are taking orders ahead.

Either way the price is the same one the order screen charges, because both read the same
field. There is no second place to keep prices up to date, which is how a printed
price list goes stale.

Specifications are free text, one `Label: value` to a line, rather than a fixed set of
columns — one device has a replaceable battery, the next is rechargeable, the one after
has a siren. The comparison table is built from whatever labels turn up, in the order they
are first met, and a device that says nothing about a row gets an em dash rather than a
blank: on a spec sheet those are different claims. A line with no label shows as a plain
bullet and stays out of the table, since a tick against "Waterproof" would be inventing a
claim the other devices never made.

**Add from the Pebblebee range** fills all of that in from the vendor's own catalogue —
name, picture, blurb, specifications and their list price — so stocking a device is not an
afternoon of retyping. Importing again refreshes what they say and leaves your mark-up
alone. Everything stays editable, and a device you got elsewhere can be typed in by hand.

The pictures are served from Pebblebee's own CDN, so the sheet needs to be online to show
them, and they remain their pictures: worth being an authorised reseller before handing
the sheet out.

### Setting a price outright

A mark-up gives you TT$264.98. A shelf wants TT$330. So a device can carry a **price** of
its own, and where one is set it wins everywhere — the cards, the sheet, the next sale —
while the mark-up stops deciding anything and starts reporting: *price set · 61.9% on
cost*. Leave the price empty and it goes back to cost plus the mark-up as before.

### When profit counts

**Delivered and paid for.** Either on its own is a promise: a tracker handed over unpaid is
a debt, and cash taken for something still in the box is owed in goods. So the hub splits
them — *Profit earned* against *Profit pending*, with what you are *Owed* beside them.

Each order line keeps the cost it was sold at, frozen. A later purchase at a worse rate can
never reach back and restate a profit already made.

## The demo account

Setting `SEED_DEMO_EMAIL`, `SEED_DEMO_NAME` and `SEED_DEMO_PASSWORD` adds a second
login you can hand to someone without exposing the real ledger. They can add, edit and
delete anything.

**Where its data lives.** The demo reads and writes a *separate set of tables*. By
default that's a `demo` schema on the same database, which costs nothing and needs no
provisioning; set `DEMO_DATABASE_URL` to put it on a different database entirely. The
build migrates both with the same schema and fills the demo with sample data — people,
orders at every stage, two cooks, money part-collected.

**How the separation is enforced.** There is no default database export in the code.
Every page and action resolves its connection through `getDb()`, which reads the demo
flag off the signed session — so the flag can't be forged by a query string or form
field, and a missed call site is a compile error rather than a silent leak. If the demo
URL ever resolved to the real tables, the app and the build both refuse to start rather
than write to the wrong place.

**Resetting.** The demo carries a banner with **Reset demo data**, which rebuilds the
sample data from scratch. Only a demo session can call it.

## Fixing mistakes

Nothing is write-once. A wrong entry can be corrected in place rather than deleted and
rebuilt:

- **Payments** — **Edit** changes the amount, method, date, or note; **Remove** deletes
  a payment recorded by mistake (a prepayment that never happened, say).
- **Order items** — **Correct items** changes quantities, drops a line by setting it to
  zero, or adds one that was missed. Lines already on the order keep the price they
  were sold at, so fixing a quantity never silently re-prices an old order at today's
  list price.
- **Batches** — **Edit** rewrites jar counts, costs, dates, and notes. Items and costs
  are replaced inside one transaction, so a failure part-way can't leave a batch
  holding half its old contents.
- Orders, people, and products were already editable.

## Reports

**Reports** covers any date period — this month, last month, last 90 days, this year,
all time, or an explicit from/to — and breaks the period down by product, by person,
and by payment method. **Download CSV** exports the same figures for your records.

One deliberate distinction: *billed* counts orders **placed** in the period, while
*collected* counts payments **received** in it. Money that arrives this month for an
order from two months ago shows up in collected, not billed — which is what makes the
figures usable for actual bookkeeping.

## Themes

Light, dark, or follow the device — the toggle sits in the header, and the choice is
remembered per device. A small inline script applies the saved theme before first
paint, so a dark-theme visitor never gets a white flash on load.

## Stack

- Next.js 15 (App Router) + TypeScript + Tailwind CSS 4
- PostgreSQL via Prisma
- Auth.js (NextAuth v5) with email + password, bcrypt-hashed

## Running locally

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy the environment template and fill it in:

   ```bash
   cp .env.example .env
   ```

   - `DATABASE_URL` — any Postgres database
   - `AUTH_SECRET` — generate one with `openssl rand -base64 32`
   - `SEED_*` — the two accounts you want created

3. Create the schema and your accounts:

   ```bash
   npx prisma migrate deploy
   npm run db:seed
   ```

4. Start it:

   ```bash
   npm run dev
   ```

   Open http://localhost:3000 and sign in.

## Deploying to Vercel

No terminal required — the build creates the database tables and both accounts for you.

1. Import this repo at [vercel.com/new](https://vercel.com/new).
2. Create a Postgres database ([Neon](https://neon.tech) and Vercel Postgres both have
   a free tier) and copy its connection string.
3. In the Vercel project's **Settings → Environment Variables**, add all eight:

   | Variable | Value |
   | --- | --- |
   | `DATABASE_URL` | the Postgres connection string |
   | `AUTH_SECRET` | a long random string (32+ characters) |
   | `SEED_OWNER_EMAIL` | your email — this is your username |
   | `SEED_OWNER_NAME` | your name |
   | `SEED_OWNER_PASSWORD` | the password you want |
   | `SEED_PARTNER_EMAIL` | her email |
   | `SEED_PARTNER_NAME` | her name |
   | `SEED_PARTNER_PASSWORD` | her password |

4. Deploy. The build runs the migrations, creates the two accounts, and seeds a
   starter product list. Sign in at your Vercel URL.

If the storage integration named the connection string something other than
`DATABASE_URL`, the build finds it anyway — it also accepts `POSTGRES_PRISMA_URL`,
`POSTGRES_URL`, `DATABASE_URL_UNPOOLED`, and `POSTGRES_URL_NON_POOLING`, preferring a
direct (non-pooled) connection for migrations. An empty value counts as unset.

### If the build fails on the database

```
Error validating datasource `db`: You must provide a nonempty URL.
```

That means no usable connection string was found. The build now stops earlier with a
plainer message naming which variables it checked. Either the database was never
attached, or the variable exists with a blank value — attach a Postgres database and
redeploy.

### Changing a password later

Edit `SEED_OWNER_PASSWORD` (or `SEED_PARTNER_PASSWORD`) in Vercel and redeploy. The
seed updates the password for an existing email, so it doubles as a password reset.

Because the seed runs on every deploy, whatever is in those variables is the password
after each deploy. Orders, people, and payments are never touched — only the two
accounts and the starter product list, and the products are only created when the
table is empty.

### Seeding from a terminal instead

If you'd rather not keep passwords in Vercel, leave the `SEED_*` variables unset (the
build skips account setup and says so) and run this once from a machine with Node
installed:

```bash
DATABASE_URL="<production connection string>" \
SEED_OWNER_EMAIL="you@example.com" SEED_OWNER_NAME="You" SEED_OWNER_PASSWORD="…" \
SEED_PARTNER_EMAIL="her@example.com" SEED_PARTNER_NAME="Her" SEED_PARTNER_PASSWORD="…" \
npm run db:seed
```

## Security notes

- Every page and every write goes through an authenticated session; there is no
  public route other than the login page.
- Sessions are signed JWTs in an httpOnly cookie, valid for 30 days.
- Passwords are bcrypt hashes (cost 12). A wrong email and a wrong password take the
  same time to reject, so the login page doesn't reveal which addresses exist.
- Pages are marked `noindex`, and there is no sign-up route — accounts only exist if
  you seed them.
- Keep `AUTH_SECRET` and `DATABASE_URL` out of git; `.env*` is already ignored.

## Tests

```bash
npm test
```

Covers the ledger math (receivables, prepayments, partial payments, overpayment
credit, cancellations, roll-ups), the batch stock maths, the report date ranges and
aggregations, and database-URL resolution.
