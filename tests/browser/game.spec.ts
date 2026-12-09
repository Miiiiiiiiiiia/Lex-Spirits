import { test, expect, type Page } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Question } from "../../src/engine/schema";
const bundledPack = {
  questions: JSON.parse(
    readFileSync(
      new URL("../../src/data/questions.json", import.meta.url),
      "utf8",
    ),
  )
    .concat(
      JSON.parse(
        readFileSync(
          new URL("../../src/data/released-content.json", import.meta.url),
          "utf8",
        ),
      ).questions,
    )
    .concat(
      JSON.parse(
        readFileSync(
          new URL("../../src/data/general-1-13-content.json", import.meta.url),
          "utf8",
        ),
      ).questions,
    )
    .concat(
      JSON.parse(
        readFileSync(
          new URL("../../src/data/through-250-content.json", import.meta.url),
          "utf8",
        ),
      ).questions,
    )
    .concat(
      JSON.parse(
        readFileSync(
          new URL("../../src/data/through-345-content.json", import.meta.url),
          "utf8",
        ),
      ).questions,
    ) as Question[],
};
async function saved(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("lex-spirits", 2);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    return new Promise<any>((resolve, reject) => {
      const r = db.transaction("state").objectStore("state").get("game");
      r.onsuccess = () => {
        resolve(r.result);
        db.close();
      };
      r.onerror = () => reject(r.error);
    });
  });
}
async function answerCurrent(page: Page, correct = true) {
  const state = await saved(page);
  const q = bundledPack.questions.find(
    (q) => q.id === state.session.queue[state.session.index],
  )!;
  if (q.type === "single") {
    await page
      .locator(".word-bank")
      .getByRole("button", {
        name: correct
          ? q.acceptedAnswers![0][0]
          : q.choices!.find((c) => !q.acceptedAnswers![0].includes(c))!,
        exact: true,
      })
      .click();
  } else if (q.type === "multi") {
    for (let i = 0; i < q.acceptedAnswers!.length; i++)
      await page
        .getByLabel(`第${i + 1}個空格`)
        .fill(correct ? q.acceptedAnswers![i][0] : "錯誤詞");
  } else if (q.type === "error") {
    await page
      .locator(".error-text")
      .getByRole("button", {
        name: q.tokens![correct ? q.errorIndex! : 0],
        exact: true,
      })
      .click();
    await page
      .locator(".word-bank")
      .getByRole("button", { name: q.acceptedAnswers![0][0], exact: true })
      .click();
  } else
    for (const pair of q.pairs!) {
      await page
        .locator(".pair-grid>div")
        .first()
        .getByRole("button", { name: new RegExp(pair.left) })
        .click();
      await page
        .locator(".pair-grid>div")
        .nth(1)
        .getByRole("button", { name: pair.right, exact: true })
        .click();
    }
  await page.getByRole("button", { name: "修復法則", exact: true }).click();
  await expect(page.locator(".answer-feedback")).toBeVisible();
  return q;
}
test("phone loop: objective answers, pause/resume, hatch and backup restore", async ({
  page,
  browser,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("./");
  await expect(
    page.getByRole("button", { name: /開始正式試煉/ }),
  ).toBeVisible();
  await page.screenshot({
    path: "docs/screenshots/home-iphone.png",
    fullPage: false,
  });
  await page.getByRole("button", { name: /3 分鐘/ }).click();
  await answerCurrent(page);
  await page.screenshot({
    path: "docs/screenshots/trial-iphone.png",
    fullPage: false,
  });
  let before = await saved(page);
  expect(before.session.answers).toHaveLength(1);
  const xp = before.xp;
  await page.getByRole("button", { name: "暫停試煉並返回家園" }).click();
  await page.reload();
  await page.getByRole("button", { name: /繼續未完成/ }).click();
  await expect(page.getByRole("button", { name: "下一道法則" })).toBeVisible();
  expect((await saved(page)).xp).toBe(xp);
  await page.getByRole("button", { name: "下一道法則" }).click();
  while (true) {
    await answerCurrent(page);
    const next = page.getByRole("button", { name: "下一道法則" });
    if (!(await next.count())) break;
    await next.click();
  }
  await page.getByRole("button", { name: "收下這次的星光" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "拾珞・初生精靈" }),
  ).toBeVisible();
  expect((await saved(page)).stage).toBe(1);
  await page.locator(".result-scene > img").evaluate(async (img) => {
    await Promise.all(img.getAnimations().map((a) => a.finished));
  });
  await page.screenshot({
    path: "docs/screenshots/hatching-iphone.png",
    fullPage: false,
  });
  await page.getByRole("button", { name: "回到精靈身邊" }).click();
  await page.getByRole("button", { name: "開啟設定與備份" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "匯出進度備份" }).click();
  const file = await (await download).path();
  expect(file).toBeTruthy();
  const context = await browser.newContext({
    baseURL: "http://127.0.0.1:4173/Lex-Spirits/",
    viewport: { width: 390, height: 844 },
  });
  const other = await context.newPage();
  await other.goto("./");
  await other.getByRole("button", { name: "開啟設定與備份" }).click();
  await other.locator("input[type=file]").first().setInputFiles(file!);
  await other.getByRole("button", { name: "確認還原這份備份" }).click();
  await expect(other.locator(".settings-message")).toContainText(
    "已還原本機備份",
  );
  expect((await saved(other)).xp).toBe((await saved(page)).xp);
  expect((await saved(other)).session).toBeNull();
  await context.close();
  expect(errors).toEqual([]);
});
test("three-minute trial reaches every Phase 1 format; wrong answer and hint do not grant false evidence", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: /3 分鐘/ }).click();
  const seen = new Set<string>();
  let first = true;
  while ((await saved(page)).session) {
    const q = await answerCurrent(page, !first);
    seen.add(q.type);
    if (first) {
      await expect(page.locator(".answer-feedback")).toContainText("答錯了");
      const state = await saved(page);
      expect(state.xp).toBe(0);
      first = false;
    }
    const next = page.getByRole("button", { name: "下一道法則" });
    if (await next.count()) await next.click();
    else await page.getByRole("button", { name: "收下這次的星光" }).click();
  }
  expect(seen.size).toBe(4);
  expect((await saved(page)).stage).toBeLessThan(2);
  await page.getByRole("button", { name: "回到精靈身邊" }).click();
  await page.getByRole("button", { name: /開始正式試煉/ }).click();
  await page.getByRole("button", { name: /查看提示/ }).click();
  await answerCurrent(page);
  const current = (await saved(page)).session.answers[0];
  expect(current.hinted).toBe(true);
  expect(current.xp).toBe(0);
});
test("PWA scoped shell, lazy world assets, offline answer and reload preserve progress", async ({
  page,
  context,
}) => {
  await page.goto("./");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const manifest = await page.evaluate(
    async () => await (await fetch("./manifest.webmanifest")).json(),
  );
  expect(manifest.start_url).toBe("./");
  expect(
    await page.evaluate(() => navigator.serviceWorker.controller!.scriptURL),
  ).toContain("/Lex-Spirits/sw.js");
  const cachesBefore = await page.evaluate(async () => {
    const keys = await caches.keys();
    let out: string[] = [];
    for (const key of keys)
      out.push(...(await (await caches.open(key)).keys()).map((r) => r.url));
    return out;
  });
  expect(cachesBefore.some((url) => url.endsWith("world.webp"))).toBe(false);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("button", { name: /開始正式試煉/ }).click();
  await answerCurrent(page);
  expect((await saved(page)).session.answers).toHaveLength(1);
  await page.getByRole("button", { name: "暫停試煉並返回家園" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: /繼續未完成/ })).toBeVisible();
  await page.screenshot({
    path: "docs/screenshots/offline-iphone.png",
    fullPage: false,
  });
  await context.setOffline(false);
  await page.getByRole("button", { name: "群島", exact: true }).click();
  await expect(page.locator(".world-map img")).toBeVisible();
  await page.waitForFunction(async () => {
    for (const key of await caches.keys())
      if (
        key.startsWith("lex-optional-") &&
        (await (await caches.open(key)).keys()).some((r) =>
          r.url.endsWith("world.webp"),
        )
      )
        return true;
    return false;
  });
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("button", { name: "群島", exact: true }).click();
  await expect(page.locator(".world-map img")).toHaveJSProperty(
    "complete",
    true,
  );
  await context.setOffline(false);
});
test("iPhone, iPad portrait/landscape and desktop layouts have valid art and no overflow", async ({
  browser,
}) => {
  for (const [name, width, height] of [
    ["iphone-se", 375, 667],
    ["ipad", 768, 1024],
    ["ipad-landscape", 1024, 768],
    ["desktop", 1440, 1000],
  ] as const) {
    const context = await browser.newContext({
      baseURL: "http://127.0.0.1:4173/Lex-Spirits/",
      viewport: { width, height },
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    await page.goto("./");
    await expect(
      page.getByRole("button", { name: /開始正式試煉/ }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
    ).toBe(false);
    const start = await page
      .getByRole("button", { name: /開始正式試煉/ })
      .boundingBox();
    if (width < 500) expect(start!.y + start!.height).toBeLessThan(height - 64);
    const images = await page
      .locator("img")
      .evaluateAll((images) =>
        images.map(
          (i) =>
            (i as HTMLImageElement).complete &&
            (i as HTMLImageElement).naturalWidth > 0,
        ),
      );
    expect(images.every(Boolean)).toBe(true);
    await page.screenshot({
      path: `docs/screenshots/home-${name}.png`,
      fullPage: false,
    });
    await page.getByRole("button", { name: "圖鑑", exact: true }).click();
    await expect(page.getByRole("heading", { name: "精靈圖鑑" })).toBeVisible();
    await page.screenshot({
      path: `docs/screenshots/codex-${name}.png`,
      fullPage: false,
    });
    await context.close();
  }
});
test("content update preserves learning and archives old law, invalid packs stay out", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: /開始正式試煉/ }).click();
  await answerCurrent(page);
  await page.getByRole("button", { name: /現在收尾/ }).click();
  await page.getByRole("button", { name: "回到精靈身邊" }).click();
  const original = await saved(page);
  const pointId = Object.keys(original.progress.formal)[0];
  const attempts = original.progress.formal[pointId].attempts;
  await page.getByRole("button", { name: "開啟設定與備份" }).click();
  const input = page.locator("input[type=file]").nth(1);
  await input.setInputFiles({
    name: "invalid.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await expect(page.locator(".settings-message")).not.toBeEmpty();
  expect((await saved(page)).content.version).toBe(original.content.version);
  const pack = structuredClone(original.content);
  pack.version = "browser-update-2";
  pack.statutes[0].version = "browser-law-v2";
  await input.setInputFiles({
    name: "review-demo.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(pack)),
  });
  await expect(page.locator(".settings-message")).toContainText(
    "通過驗證並匯入",
  );
  const updated = await saved(page);
  expect(updated.progress.formal[pointId].attempts).toBe(attempts);
  expect(updated.progress.formal[pointId].needsRecheck).toBe(true);
  expect(updated.contentHistory).toHaveLength(1);
  await expect(page.getByRole("radio", { name: /侵權行為/ })).toBeChecked();
  await page.getByRole("button", { name: "關閉視窗" }).click();
  await page.getByRole("button", { name: /開始正式試煉/ }).click();
  await expect(page.locator(".trial-body")).toBeVisible();
});
test("PWA update notice activates a new scoped cache without losing saved answers", async ({
  page,
}) => {
  const path = resolve(process.env.LEX_PREVIEW_ROOT || "dist", "sw.js");
  const original = readFileSync(path, "utf8");
  try {
    await page.goto("./");
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await page.getByRole("button", { name: /開始正式試煉/ }).click();
    await answerCurrent(page);
    await page.getByRole("button", { name: "暫停試煉並返回家園" }).click();
    const before = await saved(page);
    const modified = original.replace(
      /const VERSION = "([^"]+)"/,
      'const VERSION = "$1-e2e-update"',
    );
    expect(modified).not.toBe(original);
    writeFileSync(path, modified);
    await page.evaluate(async () => {
      const r = await navigator.serviceWorker.getRegistration();
      await r!.update();
    });
    await page.getByRole("button", { name: /新版本已就緒/ }).click();
    await expect(
      page.getByRole("button", { name: /繼續未完成/ }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /新版本已就緒/ }),
    ).toHaveCount(0);
    const after = await saved(page);
    expect(after.xp).toBe(before.xp);
    expect(after.session.answers).toHaveLength(1);
  } finally {
    writeFileSync(path, original);
  }
});
test("Phase 2 scope separates 26 content targets from playable and reviewed articles", async ({
  page,
}) => {
  await page.goto("./");
  await expect(
    page.getByRole("button", { name: /開始正式試煉/ }),
  ).toBeVisible();
  const before = await saved(page);
  await page.getByRole("button", { name: "翻開法典" }).click();
  await expect(
    page.getByRole("heading", { name: "本批擴充的法則範圍" }),
  ).toBeVisible();
  await expect(page.locator(".coverage-counts dd")).toHaveText([
    /26/,
    /26/,
    /26/,
  ]);
  for (const summary of await page.locator(".scope-chapter summary").all())
    await summary.click();
  await expect(page.locator(".scope-chapter li")).toHaveCount(26);
  await expect(
    page.getByRole("link", { name: "開啟民法第218條之1官方來源（尚未查核）" }),
  ).toHaveAttribute(
    "href",
    "https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=B0000001&flno=218-1",
  );
  const after = await saved(page);
  expect(after.progress).toEqual(before.progress);
  expect(after.xp).toBe(before.xp);
  expect(after.stage).toBe(before.stage);
  await page.locator(".sheet").evaluate((el) => {
    el.scrollTop = 0;
  });
  await page.screenshot({
    path: "docs/screenshots/phase2-content-scope-iphone.png",
    fullPage: false,
  });
});

test("existing Phase 1 save automatically receives formal content without converting demo evidence", async ({
  page,
}) => {
  await page.goto("./");
  await expect(
    page.getByRole("button", { name: /開始正式試煉/ }),
  ).toBeVisible();
  const state = await saved(page);
  const read = (name: string) =>
    JSON.parse(
      readFileSync(
        new URL(`../../src/data/${name}.json`, import.meta.url),
        "utf8",
      ),
    );
  state.content = {
    schemaVersion: 1,
    id: "pack.tw.civil.tort.demo",
    version: "0.1.0",
    catalog: read("catalog"),
    statutes: read("statutes"),
    knowledgePoints: read("knowledge-points"),
    questions: read("questions"),
  };
  await page.evaluate(async (value) => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const r = indexedDB.open("lex-spirits", 2);
      r.onsuccess = () => resolve(r.result);
    });
    await new Promise<void>((resolve) => {
      const tx = db.transaction("state", "readwrite");
      tx.objectStore("state").put(value, "game");
      tx.oncomplete = () => resolve();
    });
    db.close();
  }, state);
  await page.reload();
  await expect(
    page.getByRole("button", { name: /開始正式試煉/ }),
  ).toBeVisible();
  const upgraded = await saved(page);
  expect(upgraded.content.version).toBe("0.5.0");
  expect(
    upgraded.content.questions.filter((q: Question) => q.mode === "formal"),
  ).toHaveLength(740);
  expect(upgraded.progress.demo).toEqual(state.progress.demo);
  expect(upgraded.progress.formal).toEqual({});
});

test("visible Chinese chapter picker persists and limits the next trial to damages", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: "試煉", exact: true }).click();
  const picker = page.getByRole("region", { name: "練習章節" });
  await expect(
    picker.getByRole("heading", { name: "選擇練習章節" }),
  ).toBeVisible();
  const tort = picker.getByRole("radio", { name: /侵權行為/ });
  const damages = picker.getByRole("radio", { name: /損害賠償/ });
  await expect(tort).toBeChecked();
  await damages.check();
  await expect(tort).not.toBeChecked();
  await expect
    .poll(async () => (await saved(page)).settings.enabledChapters)
    .toEqual(["tw.civil.damages"]);
  await page.reload();
  await page.getByRole("button", { name: "試煉", exact: true }).click();
  await expect(
    page
      .getByRole("region", { name: "練習章節" })
      .getByRole("radio", { name: /損害賠償/ }),
  ).toBeChecked();
  await page.screenshot({
    path: "docs/screenshots/chapter-picker-trial-iphone.png",
  });
  await page.getByRole("button", { name: /30 秒/ }).click();
  const current = await saved(page);
  expect(current.settings.enabledChapters).toEqual(["tw.civil.damages"]);
  expect(
    current.session.queue.every(
      (id: string) =>
        current.content.questions.find((q: Question) => q.id === id)
          .chapterId === "tw.civil.damages",
    ),
  ).toBe(true);
});

test("changing scope in settings replaces a paused 184 trial and retains answered evidence", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: /開始正式試煉/ }).click();
  await answerCurrent(page);
  const before = await saved(page);
  await page.getByRole("button", { name: "暫停試煉並返回家園" }).click();
  await page.getByRole("button", { name: "開啟設定與備份" }).click();
  await page.getByRole("radio", { name: /損害賠償/ }).check();
  await expect.poll(async () => (await saved(page)).session).toBeNull();
  await page.getByRole("button", { name: "關閉視窗" }).click();
  await page.getByRole("button", { name: /開始正式試煉/ }).click();
  const after = await saved(page);
  expect(after.session.id).not.toBe(before.session.id);
  expect(after.progress).toEqual(before.progress);
  expect(after.xp).toBe(before.xp);
  expect(
    after.session.queue.every(
      (id: string) =>
        after.content.questions.find((q: Question) => q.id === id).chapterId ===
        "tw.civil.damages",
    ),
  ).toBe(true);
  await expect(page.locator(".trial-body")).toContainText("第213條");
});

test("legal hierarchy selects only article 217 and shows a persistent scope summary", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: "試煉", exact: true }).click();
  const picker = page.getByRole("region", { name: "練習章節" });
  for (const label of [
    "民法（科目）",
    "民法（法規）",
    "第二編 債",
    "第一章 通則",
    "第二節 債之標的",
  ]) {
    await picker.locator("summary").filter({ hasText: label }).click();
  }
  await picker
    .getByRole("button", { name: "第217條 · 3題", exact: true })
    .click();
  await expect
    .poll(async () => (await saved(page)).settings.enabledStatuteIds)
    .toEqual(["tw.civil.code.art217"]);
  await expect(picker.locator(".practice-selection")).toContainText(
    "本次練習範圍 · 1條",
  );
  await expect(picker.locator(".practice-selection")).toContainText(
    "第二節 債之標的 → 第217條",
  );
  await page.screenshot({
    path: "docs/screenshots/hierarchy-article-iphone.png",
  });
  await page.reload();
  await page.getByRole("button", { name: "試煉", exact: true }).click();
  await expect(page.locator(".practice-selection")).toContainText("第217條");
  await page.getByRole("button", { name: /30 秒/ }).click();
  const state = await saved(page);
  expect(
    state.session.queue.every((id: string) =>
      state.content.questions
        .find((q: Question) => q.id === id)
        .knowledgePointIds.every(
          (id: string) =>
            state.content.knowledgePoints.find((k: any) => k.id === id)
              .statuteId === "tw.civil.code.art217",
        ),
    ),
  ).toBe(true);
});

test("new general provisions batch is selectable, answers correctly, and works offline", async ({
  page,
  context,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: "試煉", exact: true }).click();
  await page.getByRole("radio", { name: /民法總則/ }).check();
  await expect
    .poll(async () => (await saved(page)).settings.enabledChapters)
    .toEqual(["tw.civil.general"]);
  await expect(page.locator(".practice-selection")).toContainText("154條");
  await page.getByRole("button", { name: /30 秒/ }).click();
  const state = await saved(page);
  expect(
    state.session.queue.every(
      (id: string) =>
        state.content.questions.find((q: Question) => q.id === id).chapterId ===
        "tw.civil.general",
    ),
  ).toBe(true);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await answerCurrent(page);
  await expect(page.locator(".answer-feedback")).toContainText("提供原文");
  await page.screenshot({
    path: "docs/screenshots/general-provisions-trial-iphone.png",
  });
  await context.setOffline(false);
});

test("expanded hierarchy reaches article 250, preserves scope, and answers a new late-range question offline", async ({
  page,
  context,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: "試煉", exact: true }).click();
  const picker = page.getByRole("region", { name: "練習章節" });
  await expect(picker).toContainText("第219、228條");
  await expect(picker).toContainText("第166條之1");
  for (const label of [
    "民法（科目）",
    "民法（法規）",
    "第二編 債",
    "第一章 通則",
    "第三節 債之效力",
    "第四款 契約",
  ])
    await picker.locator("summary").filter({ hasText: label }).click();
  await picker
    .getByRole("button", { name: "第250條 · 2題", exact: true })
    .click();
  await expect
    .poll(async () => (await saved(page)).settings.enabledStatuteIds)
    .toEqual(["tw.civil.code.art250"]);
  await expect(picker.locator(".practice-selection")).toContainText(
    "第四款 契約 → 第250條",
  );
  await page.screenshot({
    path: "docs/screenshots/article250-selection-iphone.png",
  });
  await page.reload();
  await page.getByRole("button", { name: "試煉", exact: true }).click();
  await page.getByRole("button", { name: /30 秒/ }).click();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await answerCurrent(page);
  await expect(page.locator(".answer-feedback")).toContainText("提供原文節錄");
  await expect(page.locator(".answer-feedback")).toContainText("違約金");
  await context.setOffline(false);
});

test("an ongoing unchanged 0.3 trial survives immediate addition of through-250 content", async ({
  page,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: /開始正式試煉/ }).click();
  await answerCurrent(page);
  await page.getByRole("button", { name: "暫停試煉並返回家園" }).click();
  const state = await saved(page);
  const keep = (n: number) =>
    n <= 13 || (n >= 184 && n <= 198) || (n >= 213 && n <= 218);
  state.content.statutes = state.content.statutes.filter((s: any) =>
    keep(s.number),
  );
  const ids = new Set(state.content.statutes.map((s: any) => s.id));
  state.content.knowledgePoints = state.content.knowledgePoints.filter(
    (k: any) => ids.has(k.statuteId),
  );
  const points = new Set(state.content.knowledgePoints.map((k: any) => k.id));
  state.content.questions = state.content.questions.filter((q: Question) =>
    q.knowledgePointIds.every((id) => points.has(id)),
  );
  state.content.version = "0.3.0";
  await page.evaluate(async (value) => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const r = indexedDB.open("lex-spirits", 2);
      r.onsuccess = () => resolve(r.result);
    });
    await new Promise<void>((resolve) => {
      const tx = db.transaction("state", "readwrite");
      tx.objectStore("state").put(value, "game");
      tx.oncomplete = () => resolve();
    });
    db.close();
  }, state);
  await page.reload();
  await expect(page.getByRole("button", { name: /繼續未完成/ })).toBeVisible();
  const upgraded = await saved(page);
  expect(upgraded.content.version).toBe("0.5.0");
  expect(upgraded.content.statutes).toHaveLength(359);
  expect(upgraded.session).toEqual(state.session);
  expect(upgraded.progress).toEqual(state.progress);
  expect(upgraded.xp).toBe(state.xp);
});

test("result continue starts a new trial with the same scope and duration, offline without duplicate rewards", async ({
  page,
  context,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: /開始正式試煉/ }).click();
  const first = await saved(page);
  while ((await saved(page)).session) {
    await answerCurrent(page);
    const next = page.getByRole("button", { name: "下一道法則" });
    if (await next.count()) await next.click();
    else await page.getByRole("button", { name: "收下這次的星光" }).click();
  }
  const completed = await saved(page);
  await expect(
    page.getByRole("button", { name: "略過動畫並關閉" }),
  ).toHaveCount(0);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await page.getByRole("button", { name: "繼續練習", exact: true }).click();
  await expect(page.locator(".trial-body")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const continued = await saved(page);
  expect(continued.session.id).not.toBe(first.session.id);
  expect(continued.session.duration).toBe(first.session.duration);
  expect(continued.settings).toEqual(completed.settings);
  expect(
    continued.session.queue.every(
      (id: string) =>
        continued.content.questions.find((q: Question) => q.id === id)
          .chapterId === "tw.civil.tort",
    ),
  ).toBe(true);
  expect(continued.xp).toBe(completed.xp);
  expect(continued.crystals).toBe(completed.crystals);
  expect(continued.lastSession.answers).toEqual(completed.lastSession.answers);
  await context.setOffline(false);
});

async function replaceSaved(page: Page, state: any) {
  await page.evaluate(async (value) => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const r = indexedDB.open("lex-spirits", 2);
      r.onsuccess = () => resolve(r.result);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("state", "readwrite");
      tx.objectStore("state").put(value, "game");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, state);
}

test("all-law level gain and evolution show on the result panel", async ({
  page,
}) => {
  await page.goto("./");
  await expect(
    page.getByRole("button", { name: /開始正式試煉/ }),
  ).toBeVisible();
  const state = await saved(page);
  state.xp = 112;
  state.settings.enabledChapters = ["tw.civil.damages"];
  await replaceSaved(page, state);
  await page.reload();
  await expect(
    page.getByRole("region", { name: "精靈等級與成長進度" }),
  ).toContainText("Lv.3");
  await page.getByRole("button", { name: /開始正式試煉/ }).click();
  while ((await saved(page)).session) {
    await answerCurrent(page);
    const next = page.getByRole("button", { name: "下一道法則" });
    if (await next.count()) await next.click();
    else await page.getByRole("button", { name: "收下這次的星光" }).click();
  }
  await expect(page.getByRole("dialog")).toContainText("升級！Lv.3 → Lv.4");
  await expect(page.getByRole("dialog")).toContainText("成長精靈");
  expect((await saved(page)).stage).toBe(2);
  await page.screenshot({
    path: "docs/screenshots/companion-level-result-iphone.png",
  });
});

test("old experience unlocks advanced form and crystals exchange for persistent offline home art", async ({
  page,
  context,
}) => {
  await page.goto("./");
  await expect(
    page.getByRole("button", { name: /開始正式試煉/ }),
  ).toBeVisible();
  const old = await saved(page);
  old.xp = 320;
  old.crystals = 80;
  old.stage = 0;
  delete old.ownedDecorations;
  delete old.equippedDecoration;
  await replaceSaved(page, old);
  await page.reload();
  await expect(page.locator(".companion img")).toHaveAttribute(
    "src",
    /shuro-cat-awakened-v2.webp$/,
  );
  await expect(
    page.getByRole("region", { name: "精靈等級與成長進度" }),
  ).toContainText("Lv.9");
  await page.getByRole("button", { name: "獎勵", exact: true }).click();
  await expect(page.getByRole("heading", { name: "星光小舖" })).toBeVisible();
  await page
    .getByRole("button", { name: "兌換並擺放 · 32結晶", exact: true })
    .click();
  await expect.poll(async () => (await saved(page)).crystals).toBe(48);
  await expect(page.getByRole("button", { name: "家園擺放中" })).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "兌換並擺放 · 80結晶", exact: true }),
  ).toBeDisabled();
  await page.screenshot({
    path: "docs/screenshots/crystal-decoration-shop-iphone.png",
  });
  await page.getByRole("button", { name: "家園", exact: true }).click();
  await expect(page.getByAltText("家園裝飾：月晶燈盞")).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByAltText("家園裝飾：月晶燈盞")).toBeVisible();
  await expect(page.locator(".companion img")).toHaveAttribute(
    "src",
    /shuro-cat-awakened-v2.webp$/,
  );
  const updated = await saved(page);
  expect(updated.crystals).toBe(48);
  expect(updated.xp).toBe(320);
  expect(updated.progress).toEqual(old.progress);
  expect(
    await page
      .locator(".home-decoration")
      .evaluate(
        (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
      ),
  ).toBe(true);
  await page.screenshot({
    path: "docs/screenshots/awakened-decorated-home-iphone.png",
  });
  await context.setOffline(false);
});

test("complete form art and decoration shop remain readable on small phone and tablet", async ({
  page,
}) => {
  await page.goto("./");
  await expect(
    page.getByRole("button", { name: /開始正式試煉/ }),
  ).toBeVisible();
  const state = await saved(page);
  state.xp = 640;
  state.crystals = 120;
  await replaceSaved(page, state);
  await page.reload();
  await expect(page.locator(".companion img")).toHaveAttribute(
    "src",
    /shuro-cat-complete-v2.webp$/,
  );
  for (const [width, height] of [
    [320, 568],
    [768, 1024],
  ]) {
    await page.setViewportSize({ width, height });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    await page.getByRole("button", { name: "獎勵", exact: true }).click();
    await expect(page.getByRole("heading", { name: "星光小舖" })).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    for (const img of await page.locator(".decoration-card img").all())
      expect(
        await img.evaluate(
          (el: HTMLImageElement) => el.complete && el.naturalWidth > 0,
        ),
      ).toBe(true);
    await page.getByRole("button", { name: "家園", exact: true }).click();
  }
  await page.screenshot({ path: "docs/screenshots/complete-home-ipad.png" });
});

test("cat skin uses new versioned art while keeping all saved progression and owned decorations", async ({
  page,
  context,
}) => {
  await page.goto("./");
  await expect(
    page.getByRole("button", { name: /開始正式試煉/ }),
  ).toBeVisible();
  const state = await saved(page);
  state.xp = 640;
  state.stage = 4;
  state.spiritStages["spirit.shuro"] = 4;
  state.crystals = 59;
  state.ownedDecorations = ["decor.moon-lantern", "decor.fern-planter"];
  state.equippedDecoration = "decor.fern-planter";
  state.settings.enabledChapters = ["tw.civil.contract-effects"];
  state.settings.enabledStatuteIds = ["tw.civil.code.art250"];
  await replaceSaved(page, state);
  await page.reload();
  await expect(page.locator(".companion img")).toHaveAttribute(
    "src",
    /shuro-cat-complete-v2.webp$/,
  );
  await expect(page.locator(".companion img")).toHaveAttribute(
    "alt",
    /短腿圓臉/,
  );
  await expect
    .poll(
      async () =>
        await page
          .locator(".companion img")
          .evaluate(
            (el: HTMLImageElement) => el.complete && el.naturalWidth > 0,
          ),
    )
    .toBe(true);
  await expect(page.getByAltText("家園裝飾：青瓷蕨盆")).toBeVisible();
  const after = await saved(page);
  expect(after).toEqual(state);
  await page.getByRole("button", { name: "查看拾珞與進化條件" }).click();
  await expect
    .poll(
      async () =>
        await page
          .locator(".stage-previews img")
          .evaluateAll(
            (imgs) =>
              imgs.length === 5 &&
              imgs.every(
                (img) =>
                  (img as HTMLImageElement).complete &&
                  (img as HTMLImageElement).naturalWidth > 0 &&
                  (img as HTMLImageElement).src.includes("shuro-cat-"),
              ),
          ),
    )
    .toBe(true);
  await page.locator(".stage-previews").scrollIntoViewIfNeeded();
  await page.screenshot({ path: "docs/screenshots/cat-five-forms-iphone.png" });
  await page.getByRole("button", { name: "關閉視窗" }).click();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator(".companion img")).toHaveAttribute(
    "src",
    /shuro-cat-complete-v2.webp$/,
  );
  await expect
    .poll(
      async () =>
        await page
          .locator(".companion img")
          .evaluate(
            (el: HTMLImageElement) => el.complete && el.naturalWidth > 0,
          ),
    )
    .toBe(true);
  expect(await saved(page)).toEqual(state);
  await page.screenshot({
    path: "docs/screenshots/cat-decorated-home-iphone.png",
  });
  await context.setOffline(false);
});

test("home screen installation guide offers real prompt and backup without resetting progress", async ({
  page,
}) => {
  await page.goto("./");
  await expect(
    page.getByRole("button", { name: "加入手機主畫面", exact: true }),
  ).toBeVisible();
  await page.evaluate(() => {
    const event = new Event("beforeinstallprompt", { cancelable: true });
    Object.assign(event, {
      prompt: async () => {
        (window as unknown as { installPrompted: boolean }).installPrompted =
          true;
      },
      userChoice: Promise.resolve({ outcome: "dismissed" }),
    });
    window.dispatchEvent(event);
  });
  await page
    .getByRole("button", { name: "加入手機主畫面", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "把拾珞加入手機主畫面" });
  await expect(
    dialog.getByRole("heading", { name: "iPhone／iPad" }),
  ).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "Android" })).toBeVisible();
  await dialog
    .getByRole("button", { name: "加入手機主畫面", exact: true })
    .click();
  await expect(dialog.getByRole("status")).toContainText("隨時回來");
  expect(
    await page.evaluate(
      () => (window as unknown as { installPrompted: boolean }).installPrompted,
    ),
  ).toBe(true);
  const download = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "備份目前進度" }).click();
  expect((await download).suggestedFilename()).toMatch(/^lex-spirits-backup-/);
  await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
  await expect(dialog).toContainText("桌面 App 已就緒");
  const manifest = await page.evaluate(async () =>
    (await fetch("./manifest.webmanifest")).json(),
  );
  expect(manifest.display).toBe("standalone");
  expect(manifest.scope).toBe("./");
  expect(manifest.icons[0].src).toContain("icon-cat-app-v3");
});

test("pairing instructions guide taps, reassignment stays usable, and wrong answers are red", async ({
  page,
  context,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: /開始正式試煉/ }).click();
  const state = await saved(page);
  const questions = ["match", "single", "multi", "error"].map((type) =>
    state.content.questions.find(
      (q: Question) =>
        q.type === type &&
        q.mode === "formal" &&
        (type !== "error" || q.errorIndex !== 0),
    )!,
  );
  state.session.queue = questions.map((q) => q.id);
  state.session.index = 0;
  state.session.answers = [];
  state.settings.enabledChapters = state.content.catalog.chapters.map(
    (c: any) => c.id,
  );
  delete state.settings.enabledStatuteIds;
  await replaceSaved(page, state);
  await page.reload();
  await page.getByRole("button", { name: /繼續未完成/ }).click();
  await expect(page.locator(".pair-instructions")).toContainText(
    "點選配對，不需要拖曳",
  );
  const q = questions[0];
  const left = page.locator(".pair-grid>div").first().getByRole("button");
  const right = page.locator(".pair-grid>div").nth(1);
  await expect(
    page.getByRole("button", { name: "修復法則", exact: true }),
  ).toBeDisabled();
  // Deliberately rotate every connection so no pair is correct.
  for (let i = 0; i < q.pairs!.length; i++) {
    await left.nth(i).click();
    await right
      .getByRole("button", {
        name: q.pairs![(i + 1) % q.pairs!.length].right,
        exact: true,
      })
      .click();
  }
  // Reusing a right card removes its previous connection, then auto-selects the unpaired left card.
  await left.nth(0).click();
  await right
    .getByRole("button", { name: q.pairs![0].right, exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "修復法則", exact: true }),
  ).toBeDisabled();
  for (let i = 0; i < q.pairs!.length; i++) {
    await left.nth(i).click();
    await right
      .getByRole("button", {
        name: q.pairs![(i + 1) % q.pairs!.length].right,
        exact: true,
      })
      .click();
  }
  await expect(page.locator(".pair-instructions")).toContainText(
    `已配對 ${q.pairs!.length}／${q.pairs!.length}`,
  );
  await page.getByRole("button", { name: "修復法則", exact: true }).click();
  await expect(page.locator(".answer-feedback")).toContainText("答錯了");
  await expect(left.first()).toHaveClass(/answer-wrong/);
  await expect(left.first()).toContainText("✕ 配對錯誤");
  await expect(page.locator(".your-answer-wrong")).toHaveCSS(
    "color",
    "rgb(255, 180, 180)",
  );
  await expect(left.first()).toHaveCSS("color", "rgb(255, 180, 180)");
  await page.reload();
  await page.getByRole("button", { name: /繼續未完成/ }).click();
  await expect(page.locator(".answer-feedback")).toContainText("答錯了");
  for (const type of ["single", "multi", "error"]) {
    await page.getByRole("button", { name: "下一道法則" }).click();
    const current = await answerCurrent(page, false);
    expect(current.type).toBe(type);
    await expect(page.locator(".your-answer-wrong")).toHaveCSS(
      "color",
      "rgb(255, 180, 180)",
    );
    if (type === "single")
      await expect(page.locator(".blank-seal")).toHaveClass(/answer-wrong/);
    if (type === "multi")
      await expect(page.getByLabel("第1個空格")).toHaveClass(/answer-wrong/);
  }
  await page.evaluate(async () => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await expect(page.locator(".answer-feedback.repair")).toBeVisible();
});

test("through-345 update keeps an ongoing 0.4 save and selects sale article 345 offline", async ({
  page,
  context,
}) => {
  await page.goto("./");
  await page.getByRole("button", { name: /開始正式試煉/ }).click();
  await answerCurrent(page);
  await page.getByRole("button", { name: "暫停試煉並返回家園" }).click();
  const old = await saved(page);
  old.content.version = "0.4.0";
  old.content.statutes = old.content.statutes.filter(
    (s: any) => s.number <= 250,
  );
  const ids = new Set(old.content.statutes.map((s: any) => s.id));
  old.content.knowledgePoints = old.content.knowledgePoints.filter((k: any) =>
    ids.has(k.statuteId),
  );
  const points = new Set(old.content.knowledgePoints.map((k: any) => k.id));
  old.content.questions = old.content.questions.filter((q: Question) =>
    q.knowledgePointIds.every((id) => points.has(id)),
  );
  old.ownedDecorations = ["decor.moon-lantern"];
  old.equippedDecoration = "decor.moon-lantern";
  await replaceSaved(page, old);
  await page.reload();
  await expect(page.getByRole("button", { name: /繼續未完成/ })).toBeVisible();
  const updated = await saved(page);
  expect(updated.content.version).toBe("0.5.0");
  expect(updated.content.statutes).toHaveLength(359);
  expect(updated.session).toEqual(old.session);
  expect(updated.progress).toEqual(old.progress);
  expect(updated.xp).toBe(old.xp);
  expect(updated.crystals).toBe(old.crystals);
  expect(updated.equippedDecoration).toBe("decor.moon-lantern");
  await page.getByRole("button", { name: "試煉", exact: true }).click();
  const picker = page.getByRole("region", { name: "練習章節" });
  await expect(picker).toContainText("第1～345");
  for (const label of [
    "民法（科目）",
    "民法（法規）",
    "第二編 債",
    "第二章 各種之債",
    "第一節 買賣",
    "第一款 通則",
  ]) {
    const summary = picker.locator("summary:visible").filter({ hasText: label });
    await summary.click();
  }
  await picker
    .getByRole("button", { name: "第345條 · 2題", exact: true })
    .click();
  await expect
    .poll(async () => (await saved(page)).settings.enabledStatuteIds)
    .toEqual(["tw.civil.code.art345"]);
  await expect(picker.locator(".practice-selection")).toContainText(
    "第二章 各種之債 → 第一節 買賣 → 第一款 通則 → 第345條",
  );
  await page.reload();
  await page.getByRole("button", { name: "試煉", exact: true }).click();
  await page.getByRole("button", { name: /30 秒/ }).click();
  await page.evaluate(async () => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  const q = await answerCurrent(page);
  expect(q.id).toMatch(/^q\.civil\.345\./);
  await expect(page.locator(".answer-feedback.correct")).toContainText(
    "移轉財產權",
  );
  await expect(page.locator(".answer-feedback")).toContainText("支付價金");
  expect(
    (await saved(page)).session.queue.every((id: string) =>
      id.startsWith("q.civil.345."),
    ),
  ).toBe(true);
});
