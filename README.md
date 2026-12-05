# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **src/app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **example** directory and create a blank **src/app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.

## Backorders

Products can be ordered beyond their stock, up to 99 units per cart line, when `allow_backorder` is on. Zero-stock products then show "Available on backorder". The sample listings (`collection-*`, `burst-*`) have it off, so they show "Sold out" until a seller confirms the item, price and stock.

For an existing Supabase database, run `supabase/10_allow_backorders.sql` in the SQL Editor, then reload the app. For a fresh setup, run it after the earlier numbered SQL files. If you run `03` or `05` again afterwards, set `allow_backorder = false` on their rows again. Until the migration runs, the app and checkout keep the old stock limits.

Stock can go below zero: -3 means 3 units are owed to customers, and `order_items.backordered` records how many units of each line are waiting. Restock by adding to stock (`stock = stock + 10`), not by overwriting it, so owed units are counted.

Run `supabase/11_restock_cancelled_orders.sql` after `10`. When you change an order's status to `cancelled`, its units go back into stock and its `sold` count drops. Changing it back takes them again. Deleting an order that hasn't shipped also returns its units. Re-running `02_seed.sql` updates the listings but leaves stock and sold counts alone.

Shoppers see backorders on the product page (for example, "2 in stock, 3 on backorder"), in My orders and on the order page, until the order ships.

## Order tracking, reviews and wishlist

Run `supabase/20_reviews_and_tracking.sql` once in the SQL Editor, after `19`. Then:

- **Order tracking**: an order page shows when each step happened: placed, preparing to ship, on the way, delivered, or when it was cancelled. Shoppers see only the status and time, never staff notes.
- **Reviews**: once an order is delivered, each item on its page has **Write a review**, or your stars and **Edit review** if you've written one. **Account → My reviews** lists items to review and your reviews, with **Edit** and **Remove**. A removed review's item can be reviewed again. Reviews are public without the shopper's name.
- **Product pages** show the average rating, how many reviews gave each number of stars, and the reviews, 10 at a time with **Show more reviews**.
- **Wishlist** items that got cheaper since you saved them say so, e.g. "KSh 200 less than when you saved it". Items saved before you run `20` count from that day's price.

Until `20` has run, order pages show the steps without dates, product pages show the 20 newest reviews, and editing or removing a review shows a message asking for the update.

## Shop admin

The app has admin screens for running the shop: an overview of what needs doing, orders, products and stock, return requests and reports. Only accounts listed in the database's `admins` table can open them. Everyone else is sent back to the shop. The database also checks this on every admin action, so hiding the screens isn't the only protection. The app never holds a Supabase service key.

### Setting it up

1. In the Supabase SQL Editor, run these files one at a time, in this order. Each must finish without errors before you run the next.
   - `supabase/12_admin_role.sql`: who is an admin, and what admins can read.
   - `supabase/13_stock_movements.sql`: a log of every stock change, plus restock and stock-count actions.
   - `supabase/14_order_admin.sql`: order status changes, the ready-to-ship check and the overview.
   - `supabase/15_returns_admin.sql`: handling return requests.
   - `supabase/16_ship_lock.sql`: makes **Mark as shipped** safe when two admins work at once (it locks the order's products while checking stock).
   - `supabase/17_product_editor.sql`: adding products, editing their details, and uploading product photos (admins only).
   - `supabase/18_search_and_sales.sql`: finding orders by phone number however it was typed, and the sales report.
   - `supabase/19_reports.sql`: orders by status, best sellers by order value, and what's owed of each best seller, for Reports.
2. Make your own account an admin. Sign up in the app first, then run this with your email:

   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'you@example.com';
   ```

   To remove an admin, run `delete from public.admins where user_id = '…';`.
3. Sign out of the app and back in. **Account → Shop admin → Admin** now appears.

### Using it

- **Add a product** with **Products → Add product**. Give it a photo, name, category, price and the units on the shelf now. The opening stock goes into the stock history like a delivery. A product can be added off sale, so you can finish it before customers see it. New products take backorders unless you switch **Allow backorders** off in the form.
- **Edit a product's details** (name, category, description, options, photo, free delivery, flash deal) with **Edit details** on its admin page. Price, stock, on sale and backorders have their own forms on that page. If another admin saved the same product while you were editing, your save is refused and nothing is overwritten. Load their changes and try again.
- Photos are shrunk to at most 1,200 pixels and saved as new files in the `product-images` bucket under `uploads/`. Replacing a photo doesn't delete the old file.
- Products can't be deleted, because orders and the stock history point at them. Switch one **off sale** to hide it from the shop.
- **Restock from the product's admin page** (Products → the product → Restock → **Add to stock**), not by editing `stock` in the Table Editor. The button adds to stock and records why. Table Editor edits are still logged, but only as "manual edit". Use **Count stock** when you've counted what's on the shelf; the app works out the right number, keeping units already promised to unshipped orders in mind.
- An order can only be marked **Shipped** when every unit in it is on the shelf. Shelf units go to the oldest orders first, so the order list shows which orders are ready and which are still waiting for stock.
- Cancelling an order puts its units back into stock. Marking a return **Received** lets you choose whether its units go back into stock. Leave that off for damaged goods.
- **Refunded** only records that you've sent the money. Payments aren't connected yet, so nothing is paid from the app.
- **Search orders** by order number, customer name or phone. A phone search finds the order however the number was typed: `0712 345 678`, `+254712345678` and `712345678` all find the same orders.
- **Reports**: **More → Reports**, or **Reports** next to Today on the Overview. Pick the last 7 days, 30 days or 12 weeks to see:
  - the ordered value, how it compares with the period before, and the number of orders, average order and cancelled value;
  - ordered value or number of orders per day (or per week). Point at or tap a bar for its numbers, or use **Show as table**;
  - **Orders by status**: the orders placed in the period, by where they stand now, cancelled ones included. Tap a status, or **View orders**, to open those orders in Orders. The list then shows only orders placed on those days, with a chip such as "Placed 29 Nov – 5 Dec"; tap its cross to see every day again;
  - **Best sellers**, by pieces or by order value, with how many units customers are still owed.

  Ordered value counts every order that isn't cancelled, at its total including delivery, on the day it was placed (Nairobi time). It's not money received: payments aren't connected yet, and refunds aren't taken off.
- Notes you add to orders and returns are for staff only. Customers see the new status, not your notes.

### Checking the SQL

`node scripts/check-admin-sql.mjs` runs migrations `01`–`20` in a temporary in-memory database and tests the admin rules: who can act, stock maths, ready-to-ship, order and return status changes, adding and editing products, phone search, the sales report and orders by status. It also tests the shopper features from `20`: order timelines, editing reviews, review pages and wishlist prices. It doesn't touch your real Supabase project.
