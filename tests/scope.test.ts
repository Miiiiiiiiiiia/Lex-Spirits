import { describe, it, expect } from "vitest";
import {
  contentScope,
  ScopeSchema,
  getScopeCoverage,
  checkOfficialResponse,
} from "../src/engine/scope";
import { demoPack as bundledPack } from "../src/data/content";
import { initialState } from "../src/storage/game";
describe("approved Phase 2 content scope", () => {
  it("covers exactly 184–198 and 213–218 plus 218-1 without gaps or unintended articles", () => {
    const keys = contentScope.articles.map((a) => a.officialArticleKey);
    expect(keys).toEqual([
      ...Array.from({ length: 15 }, (_, i) => String(184 + i)).flatMap((key) =>
        key === "191" ? [key, "191-1", "191-2", "191-3"] : [key],
      ),
      ...Array.from({ length: 6 }, (_, i) => String(213 + i)).flatMap((key) =>
        key === "216" ? [key, "216-1"] : [key],
      ),
      "218-1",
    ]);
    expect(keys).toHaveLength(26);
    expect(new Set(contentScope.articles.map((a) => a.statuteId)).size).toBe(
      26,
    );
  });
  it("does not treat an approved product scope as a player memory record", () => {
    const initial = initialState();
    expect(initial.progress.demo).toEqual({});
    expect(initial.progress.formal).toEqual({});
    expect(initial.xp).toBe(0);
    expect(initial.stage).toBe(0);
  });
  it("does not unlock empty or unreviewed chapters", () => {
    const rows = getScopeCoverage(bundledPack);
    expect(rows.filter((r) => r.demoQuestionCount > 0)).toHaveLength(1);
    expect(rows.reduce((n, r) => n + r.formalQuestionCount, 0)).toBe(0);
    expect(
      rows.filter((r) => r.sourceVerified || r.legalReviewed),
    ).toHaveLength(0);
    expect(
      bundledPack.catalog.chapters.find((c) => c.id === "tw.civil.damages")!
        .enabled,
    ).toBe(false);
  });
  it("keeps 218 and 218-1 distinct and generates an exact official source URL", () => {
    const added = contentScope.articles.find(
      (a) => a.officialArticleKey === "218-1",
    )!;
    expect(added.articleNumber).toBe(218);
    expect(added.articleSuffix).toBe("1");
    expect(new URL(added.sourceUrl).searchParams.get("flno")).toBe("218-1");
    expect(added.statuteId).not.toBe(
      contentScope.articles.find((a) => a.officialArticleKey === "218")!
        .statuteId,
    );
  });
  it("rejects duplicate IDs, untrusted hosts and mismatched law/article queries", () => {
    const duplicate = structuredClone(contentScope);
    duplicate.articles.push(duplicate.articles[0]);
    expect(() => ScopeSchema.parse(duplicate)).toThrow();
    const wrong = structuredClone(contentScope);
    wrong.articles[0].sourceUrl = wrong.articles[0].sourceUrl.replace(
      "law.moj.gov.tw",
      "example.com",
    );
    expect(() => ScopeSchema.parse(wrong)).toThrow();
    const other = structuredClone(contentScope);
    other.articles[0].sourceUrl = other.articles[0].sourceUrl.replace(
      "flno=184",
      "flno=198",
    );
    expect(() => ScopeSchema.parse(other)).toThrow();
  });
});
describe("official source capture is not legal review", () => {
  const a = contentScope.articles[0];
  const fixture = {
    status: 200,
    url: a.sourceUrl,
    contentType: "text/html; charset=utf-8",
    html: "<html><title>全國法規資料庫</title><article>第 184 條</article></html>",
  };
  it("marks a successful captured page as still requiring review", () => {
    expect(checkOfficialResponse(a, fixture)).toEqual({
      captureState: "captured-needs-legal-review",
      officialVerified: false,
      legalReviewed: false,
    });
  });
  it("rejects denials and challenge pages even if HTML exists", () => {
    expect(() =>
      checkOfficialResponse(a, { ...fixture, status: 403 }),
    ).toThrow();
    expect(() =>
      checkOfficialResponse(a, {
        ...fixture,
        html: fixture.html + "<p>Access denied captcha</p>",
      }),
    ).toThrow();
    expect(() =>
      checkOfficialResponse(a, {
        ...fixture,
        html: "<h1>全國法規資料庫</h1><p>請完成 人機驗證</p>",
      }),
    ).toThrow();
  });
  it("rejects redirected hosts, wrong response types and wrong article content", () => {
    expect(() =>
      checkOfficialResponse(a, { ...fixture, url: "https://example.com/" }),
    ).toThrow();
    expect(() =>
      checkOfficialResponse(a, {
        ...fixture,
        contentType: "application/octet-stream",
      }),
    ).toThrow();
    expect(() =>
      checkOfficialResponse(a, {
        ...fixture,
        html: "<p>全國法規資料庫 第198條</p>",
      }),
    ).toThrow();
  });
  it("handles the alternate hyphen/之 display of an added article without merging it with its parent", () => {
    const a = contentScope.articles.at(-1)!;
    expect(
      checkOfficialResponse(a, {
        ...fixture,
        url: a.sourceUrl,
        html: "<p>全國法規資料庫 第218-1條</p>",
      }).officialVerified,
    ).toBe(false);
    expect(
      checkOfficialResponse(a, {
        ...fixture,
        url: a.sourceUrl,
        html: "<p>全國法規資料庫 第218之1條</p>",
      }).officialVerified,
    ).toBe(false);
    expect(() =>
      checkOfficialResponse(a, {
        ...fixture,
        url: a.sourceUrl,
        html: "<p>全國法規資料庫 第218條</p>",
      }),
    ).toThrow();
  });
});
