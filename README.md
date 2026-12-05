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
