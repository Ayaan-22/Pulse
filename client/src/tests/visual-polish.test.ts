import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

/**
 * Property-Based Tests for Visual Polish
 *
 * Property 19: Visual Aesthetic Compliance
 * Validates: Requirements 8.1, 8.2 (Premium Colors, Sidebar Structure)
 */

describe("Visual Polish - Property Tests", () => {
  const cssPath = path.resolve(__dirname, "../index.css");
  const cssContent = fs.readFileSync(cssPath, "utf-8");

  describe("Property 19: Visual Aesthetic Compliance", () => {
    it("should contain premium color tokens for Discord and WhatsApp", () => {
      // Discord Blurple
      expect(cssContent).toContain("#5865f2");
      // WhatsApp Teal (New strict token)
      expect(cssContent).toContain("#00a884");
      // Discord Dark BG
      expect(cssContent).toContain("#313338");
      // WhatsApp Beige Doodle BG
      expect(cssContent).toContain("#efeae2");
    });

    it("should define doodle background utility", () => {
      // Check for the doodle class
      expect(cssContent).toContain(".wa-doodle-bg");
      expect(cssContent).toContain("background-image: url");
    });
  });
});
