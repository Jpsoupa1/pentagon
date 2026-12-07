import { describe, expect, it } from "vitest";
import { pluralizar } from "./plural";

describe("pluralizar", () => {
  it("usa o plural para zero", () => {
    expect(pluralizar(0, "aberto", "abertos")).toBe("0 abertos");
  });
  it("usa o singular para um", () => {
    expect(pluralizar(1, "aberto", "abertos")).toBe("1 aberto");
  });
  it("usa o plural para dois ou mais", () => {
    expect(pluralizar(2, "aberto", "abertos")).toBe("2 abertos");
  });
});
