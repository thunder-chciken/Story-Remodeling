import { getStore, handle, json } from "@/lib/schedule/server/api";
import { getVapid } from "@/lib/schedule/server/push";

export const GET = handle(async () => {
  const store = getStore();
  const [data, vapid, subs] = await Promise.all([
    store.getAll(),
    getVapid(store),
    store.listSubs(),
  ]);
  return json({
    ...data,
    status: {
      storage: store.kind,
      vapidKey: vapid.publicKey,
      devices: subs.length,
    },
  });
});
