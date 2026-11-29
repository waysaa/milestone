import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";
import worker from "../worker/index.js";

test("serves existing static assets without a fallback", async () => {
  const calls = [];
  const response = await worker.fetch(new Request("https://example.test/assets/app.js"), {
    ASSETS: {
      fetch: async (request) => {
        calls.push(new URL(request.url).pathname);
        return new Response("asset", { status: 200 });
      },
    },
  });

  assert.equal(response.status, 200);
  assert.deepEqual(calls, ["/assets/app.js"]);
});

test("falls back to index.html for an unknown app route", async () => {
  const calls = [];
  const response = await worker.fetch(
    new Request("https://example.test/flow/step-two?source=share", {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async (request) => {
          const url = new URL(request.url);
          calls.push(url.pathname + url.search);
          return new Response(url.pathname === "/index.html" ? "app" : "missing", {
            status: url.pathname === "/index.html" ? 200 : 404,
          });
        },
      },
    },
  );

  assert.equal(response.status, 200);
  assert.deepEqual(calls, ["/flow/step-two?source=share", "/index.html"]);
});

test("does not turn missing API or write requests into the app shell", async () => {
  for (const request of [
    new Request("https://example.test/api/missing", { headers: { accept: "application/json" } }),
    new Request("https://example.test/flow", { method: "POST", headers: { accept: "text/html" } }),
  ]) {
    let calls = 0;
    const response = await worker.fetch(request, {
      ASSETS: {
        fetch: async () => {
          calls += 1;
          return new Response("missing", { status: 404 });
        },
      },
    });

    assert.equal(response.status, 404);
    assert.equal(calls, 1);
  }
});

test("emits the files required by Sites packaging", async () => {
  await access(new URL("../dist/client/index.html", import.meta.url));
  await access(new URL("../dist/server/index.js", import.meta.url));
  await access(new URL("../dist/.openai/hosting.json", import.meta.url));
});

test("ships the era viewer and its five scenes from the default entry", async () => {
  const client = new URL("../dist/client/", import.meta.url);
  const home = await readFile(new URL("index.html", client), "utf8");
  assert.match(home, /href="\/studies\/creek-hamlet\/index\.html"/);
  const viewer = new URL("studies/creek-hamlet/", client);
  for (const file of [
    "index.html", "settlement.html", "source/era-shell.js", "source/era-evolution.js", "source/era-hud.css",
    "sailing/index.html", "industrial/index.html", "modern/index.html",
  ]) {
    await access(new URL(file, viewer));
  }
  for(const retired of ["hamlet.glb","medieval/river-town.glb","source/review.bundle.js","source/scene-data.js","renders/"]){
    await assert.rejects(access(new URL(retired,viewer)),{code:"ENOENT"});
  }
  for(const era of ["sailing","industrial","modern"]){
    const bookmark=await readFile(new URL(era+"/index.html",viewer),"utf8");
    assert.ok(bookmark.length<1800&&bookmark.includes("location.replace")&&bookmark.includes(era));
  }
  for(const path of ["studies/era-growth","studies/ironworks","studies/modern-harbor","studies/sail-harbor/port"]){
    const page=await readFile(new URL(path+"/index.html",client),"utf8");
    assert.match(page,/era-shell\.js/);assert.match(page,/<canvas/);
    assert.doesNotMatch(page,/<(?:footer|header)\b|id="(?:master|step|seed|weather|light|allViews)"|data-view=/,
      path+" duplicates the shared scene menu");
    assert.match(page,/<script[^>]+type="module"[^>]+src=/);
  }
  const growth=new URL("studies/era-growth/",client);
  const scene=await readFile(new URL("index.html",growth),"utf8");
  const bundle=scene.match(/<script[^>]*type="module"[^>]*src="([^"]+)"/);
  assert.ok(bundle);await access(new URL(bundle[1],growth));
  for(const model of ["models/yam-mound.glb","medieval/models/detail-market-line.glb","medieval/models/detail-poplar.glb"])
    await access(new URL(model,growth));
  await assert.rejects(access(new URL("regions/models/",growth)),{code:"ENOENT"});
  await assert.rejects(access(new URL("pixel/", client)), { code: "ENOENT" });
});
