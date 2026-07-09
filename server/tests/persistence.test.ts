import { describe, it, expect } from "vitest";
import { openDb } from "../src/db.js";
import { randomUUID } from "node:crypto";

describe("message persistence", () => {
  it("orders messages within a room by id ascending", () => {
    const db = openDb(":memory:");
    const uid = randomUUID();
    const rid = randomUUID();
    db.prepare("INSERT INTO users(id,username,password_hash,created_at) VALUES (?,?,?,?)")
      .run(uid, "alice", "x", Date.now());
    db.prepare("INSERT INTO rooms(id,name,is_dm,created_at) VALUES (?,?,0,?)")
      .run(rid, "test-room-" + rid.slice(0, 6), Date.now());
    const now = Date.now();
    for (const b of ["hi", "there", "friend"]) {
      db.prepare("INSERT INTO messages(room_id,user_id,body,created_at) VALUES (?,?,?,?)")
        .run(rid, uid, b, now);
    }
    const rows = db.prepare(
      "SELECT body FROM messages WHERE room_id = ? ORDER BY id ASC"
    ).all(rid) as { body: string }[];
    expect(rows.map((r) => r.body)).toEqual(["hi", "there", "friend"]);
  });
});
