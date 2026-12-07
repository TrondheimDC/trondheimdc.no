import { RenderPlugin } from "@11ty/eleventy";
import site from "./_data/site.js";
import { googleCalendarUrl, outlookCalendarUrl } from "./assets/js/calendar.js";
import { sessionEvent } from "./_lib/session-calendar.js";

export default function (eleventyConfig) {
  // Optional path prefix for staging deploys under a subpath.
  // Set via ELEVENTY_PATH_PREFIX env var; defaults to "/" (production root).
  const pathPrefix = process.env.ELEVENTY_PATH_PREFIX || "/";

  // RenderPlugin enables {% renderFile %} so long-form prose can live in
  // Markdown files (_includes/content/{no,en}/*.md) and be rendered into sections.
  eleventyConfig.addPlugin(RenderPlugin);

  // Pass through static assets. The duck mascot ships as part of the normal
  // JS/CSS bundle; the duck-mate engine is lazy-loaded from assets/js at runtime.
  eleventyConfig.addPassthroughCopy("assets/images");
  eleventyConfig.addPassthroughCopy("assets/fonts");
  eleventyConfig.addPassthroughCopy("assets/css");
  eleventyConfig.addPassthroughCopy("assets/js");

  // i18n translation filter — UI strings/labels only. Supports dot notation
  // ("nav.about"). Long-form content uses Markdown + renderFile instead.
  eleventyConfig.addFilter("t", function (key, lang) {
    const i18n = this.ctx?.i18n || {};
    const strings = i18n[lang] || i18n["no"] || {};
    const parts = key.split(".");
    let val = strings;
    for (const part of parts) {
      val = val?.[part];
    }
    return val ?? key;
  });

  // Locale-aware date formatting. lang "en" -> en-GB, otherwise nb-NO.
  eleventyConfig.addFilter("date", function (value, lang) {
    const locale = lang === "en" ? "en-GB" : "nb-NO";
    return new Date(value).toLocaleDateString(locale, {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  });

  // Format Sessionize's UTC timestamps in the event's local timezone.
  eleventyConfig.addFilter("isoTime", function (value) {
    if (!value) return "";
    return new Intl.DateTimeFormat("nb-NO", {
      timeZone: "Europe/Oslo",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date(value));
  });

  // Resolve Sessionize objects by ID in templates.
  eleventyConfig.addFilter("speakerById", function (speakers, id) {
    if (!Array.isArray(speakers) || !id) return null;
    return speakers.find((speaker) => speaker.id === id) ?? null;
  });

  eleventyConfig.addFilter("roomById", function (rooms, id) {
    if (!Array.isArray(rooms) || !id) return null;
    return rooms.find((room) => room.id === id) ?? null;
  });

  eleventyConfig.addFilter("sessionById", function (sessions, id) {
    if (!Array.isArray(sessions) || id === undefined || id === null || id === "") return null;
    const needle = String(id);
    return sessions.find((session) => String(session.id) === needle) ?? null;
  });

  // Web-calendar deep links for a session, built with the same code as the
  // dialog's, so the static talk pages work without JavaScript.
  eleventyConfig.addFilter("googleCalendarUrl", function (session, speakers, url) {
    return googleCalendarUrl(sessionEvent(session, { speakers, url }));
  });

  eleventyConfig.addFilter("outlookCalendarUrl", function (session, speakers, url) {
    return outlookCalendarUrl(sessionEvent(session, { speakers, url }));
  });

  // Plain-text excerpt for meta descriptions.
  eleventyConfig.addFilter("excerpt", function (value, length = 160) {
    const text = String(value ?? "").replace(/\s+/g, " ").trim();
    return text.length > length ? `${text.slice(0, length - 1).trimEnd()}…` : text;
  });

  // Serialize a value to JSON, e.g. for embedding in a data-* attribute.
  eleventyConfig.addFilter("json", function (value) {
    return JSON.stringify(value ?? null);
  });

  eleventyConfig.addFilter("jsonLd", function (value) {
    return JSON.stringify(value ?? null).replace(/</g, "\\u003c");
  });

  // Pages for hidden features are skipped at build time; their source is kept.
  const hiddenPages = {
    program: ["program/index.njk", "en/program/index.njk", "program-ics.11ty.js"],
    speakers: ["speakers/index.njk", "en/speakers/index.njk", "speakers-info/index.njk", "en/speakers-info/index.njk"],
    partners: ["bli-partner/index.njk", "en/become-a-partner/index.njk"],
  };
  for (const [flag, patterns] of Object.entries(hiddenPages)) {
    if (!site.featureFlags[flag]) patterns.forEach((pattern) => eleventyConfig.ignores.add(pattern));
  }

  // Watch targets
  eleventyConfig.addWatchTarget("assets/css/");
  eleventyConfig.addWatchTarget("assets/js/");

  return {
    pathPrefix,
    dir: {
      input: ".",
      output: "_site",
      includes: "_includes",
      layouts: "_layouts",
      data: "_data",
    },
    templateFormats: ["njk", "md", "html", "11ty.js"],
    htmlTemplateEngine: "njk",
    markdownTemplateEngine: "njk",
  };
}
