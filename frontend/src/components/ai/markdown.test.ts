import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Markdown } from "./markdown";

const render = (text: string) => renderToStaticMarkup(createElement(Markdown, { text }));

describe("Markdown (AI coach answers)", () => {
  it("renders paragraphs, bold, code and lists", () => {
    const html = render("Your bench is **50 kg** now.\n\n- Add `2.5 kg`\n- Rest well\n\n1. Warm up\n2. Lift");
    expect(html).toContain("<strong");
    expect(html).toContain(">50 kg</strong>");
    expect(html).toContain("<code");
    expect(html.match(/<li>/g)).toHaveLength(4);
    expect(html).toContain("<ul");
    expect(html).toContain("<ol");
  });

  it("never turns answer text into markup", () => {
    const html = render('<img src=x onerror="alert(1)"> **hi**');
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
  });
});
