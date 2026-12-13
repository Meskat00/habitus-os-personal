import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, deleteDoc, collection, getDocs } from "firebase/firestore";

const OWNER = JSON.parse(readFileSync("owner.json", "utf8")).uid;
const STRANGER = "someone-else-uid";

let env;

const envelope = (uid, extra = {}) => ({
  _owner: uid,
  _schema: 1,
  _rev: 1,
  _uAt: Date.now(),
  ...extra,
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-habitus",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
});

const asOwner = () => env.authenticatedContext(OWNER).firestore();
const asStranger = () => env.authenticatedContext(STRANGER).firestore();
const asGuest = () => env.unauthenticatedContext().firestore();

describe("owner", () => {
  it("can write and read a task with the sync envelope", async () => {
    const db = asOwner();
    const ref = doc(db, `users/${OWNER}/tasks/t1`);
    await assertSucceeds(setDoc(ref, envelope(OWNER, { title: "Read", done: false })));
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(getDocs(collection(db, `users/${OWNER}/tasks`)));
  });

  it("can write the device, profile and timer bookkeeping docs", async () => {
    const db = asOwner();
    await assertSucceeds(
      setDoc(doc(db, `users/${OWNER}/devices/d1`), envelope(OWNER, { name: "Laptop" })),
    );
    await assertSucceeds(
      setDoc(doc(db, `users/${OWNER}/profile/settings`), envelope(OWNER, { prefs: { theme: "dark" } })),
    );
    await assertSucceeds(
      setDoc(doc(db, `users/${OWNER}/syncMetadata/activeTimer`), envelope(OWNER, { deviceId: "d1" })),
    );
  });

  it("can soft-delete (tombstone) and hard-delete", async () => {
    const db = asOwner();
    const ref = doc(db, `users/${OWNER}/notes/n1`);
    await assertSucceeds(setDoc(ref, envelope(OWNER, { body: "x" })));
    await assertSucceeds(setDoc(ref, envelope(OWNER, { _rev: 2, _del: Date.now() })));
    await assertSucceeds(deleteDoc(ref));
  });

  it("cannot write without the envelope", async () => {
    const db = asOwner();
    const ref = doc(db, `users/${OWNER}/tasks/t2`);
    await assertFails(setDoc(ref, { title: "no envelope" }));
    await assertFails(setDoc(ref, envelope(OWNER, { _schema: 2 })));
    await assertFails(setDoc(ref, envelope(OWNER, { _rev: "1" })));
    await assertFails(setDoc(ref, envelope(OWNER, { _rev: 0 })));
    await assertFails(setDoc(ref, envelope(OWNER, { _uAt: "now" })));
    await assertFails(setDoc(ref, envelope("not-the-owner")));
  });

  it("cannot use a collection the app does not know", async () => {
    const db = asOwner();
    await assertFails(setDoc(doc(db, `users/${OWNER}/secrets/x`), envelope(OWNER)));
    await assertFails(getDoc(doc(db, `users/${OWNER}/secrets/x`)));
  });

  it("cannot write the user document itself or deeper paths", async () => {
    const db = asOwner();
    await assertFails(setDoc(doc(db, `users/${OWNER}`), envelope(OWNER)));
    await assertFails(setDoc(doc(db, `users/${OWNER}/tasks/t1/sub/x`), envelope(OWNER)));
  });

  it("cannot write outside users/", async () => {
    const db = asOwner();
    await assertFails(setDoc(doc(db, "public/x"), envelope(OWNER)));
  });
});

describe("anyone else", () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), `users/${OWNER}/tasks/t1`), envelope(OWNER, { title: "private" }));
    });
  });

  it("a signed-in stranger cannot read or write the owner's data", async () => {
    const db = asStranger();
    await assertFails(getDoc(doc(db, `users/${OWNER}/tasks/t1`)));
    await assertFails(setDoc(doc(db, `users/${OWNER}/tasks/t2`), envelope(OWNER)));
    await assertFails(deleteDoc(doc(db, `users/${OWNER}/tasks/t1`)));
  });

  it("a signed-in stranger cannot use their own space either", async () => {
    const db = asStranger();
    await assertFails(setDoc(doc(db, `users/${STRANGER}/tasks/t1`), envelope(STRANGER)));
    await assertFails(getDoc(doc(db, `users/${STRANGER}/tasks/t1`)));
  });

  it("a signed-out visitor cannot read or write", async () => {
    const db = asGuest();
    await assertFails(getDoc(doc(db, `users/${OWNER}/tasks/t1`)));
    await assertFails(setDoc(doc(db, `users/${OWNER}/tasks/t2`), envelope(OWNER)));
  });
});
