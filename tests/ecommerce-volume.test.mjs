import test from "node:test";
import assert from "node:assert/strict";
import { volumeOffer } from "../src/lib/ecommerce/volume-policy.mjs";
test("volume offer follows approved candidate thresholds per eligible SKU", () => {
 for (const [q,p] of [[1,0],[9,0],[10,10],[19,10],[20,15],[29,15],[30,20],[100,20]]) assert.equal(volumeOffer(q,true),p);
});
test("disabled products and invalid quantities never advertise discounts", () => {
 for (const q of [0,-10,10.5,"30",NaN,Infinity]) assert.equal(volumeOffer(q,true),0);
 assert.equal(volumeOffer(30),0);
 assert.equal(volumeOffer(30,false),0);
});
