// Run with: npm test   (needs Node.js 22.6 or newer for TypeScript support)
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  areaForPath,
  decideAccess,
  needsProfile,
  parsePortal,
  portalFromNext,
  postLoginPath,
  safeNextPath,
  type AccessProfile,
} from "./routes.ts";

const admin: AccessProfile = { role: "admin", is_active: true };
const teacher: AccessProfile = { role: "teacher", is_active: true };
const student: AccessProfile = { role: "student", is_active: true };

describe("areaForPath", () => {
  it("maps role areas and their sub-pages", () => {
    assert.equal(areaForPath("/admin"), "admin");
    assert.equal(areaForPath("/admin/profile"), "admin");
    assert.equal(areaForPath("/teacher/marks/5"), "teacher");
    assert.equal(areaForPath("/student/results"), "student");
  });

  it("does not match look-alike public paths", () => {
    assert.equal(areaForPath("/administrator"), null);
    assert.equal(areaForPath("/teachers"), null);
    assert.equal(areaForPath("/students-info"), null);
    assert.equal(areaForPath("/login"), null);
    assert.equal(areaForPath("/"), null);
    assert.equal(areaForPath("/x/admin"), null);
  });
});

describe("safeNextPath", () => {
  it("accepts a path inside the user's own area", () => {
    assert.equal(safeNextPath("/admin/profile", "admin"), "/admin/profile");
    assert.equal(safeNextPath("/teacher?tab=1", "teacher"), "/teacher?tab=1");
  });

  it("drops the hash", () => {
    assert.equal(safeNextPath("/student#top", "student"), "/student");
  });

  it("rejects another role's area", () => {
    assert.equal(safeNextPath("/admin", "student"), null);
    assert.equal(safeNextPath("/teacher/marks", "admin"), null);
  });

  it("rejects external and protocol-relative URLs", () => {
    assert.equal(safeNextPath("https://evil.example/admin", "admin"), null);
    assert.equal(safeNextPath("//evil.example/admin", "admin"), null);
    assert.equal(safeNextPath("/\\evil.example", "admin"), null);
    assert.equal(safeNextPath("javascript:alert(1)", "admin"), null);
    assert.equal(safeNextPath("/admin@evil.example", "admin"), null);
  });

  it("rejects non-strings, empty, control characters and huge values", () => {
    assert.equal(safeNextPath(undefined, "admin"), null);
    assert.equal(safeNextPath(null, "admin"), null);
    assert.equal(safeNextPath("", "admin"), null);
    assert.equal(safeNextPath("/admin\n/x", "admin"), null);
    assert.equal(safeNextPath(`/admin/${"a".repeat(400)}`, "admin"), null);
  });

  it("does not let encoded tricks escape the area", () => {
    assert.equal(safeNextPath("/admin/../teacher", "admin"), null);
    assert.equal(safeNextPath("/%2F%2Fevil.example", "admin"), null);
  });
});

describe("postLoginPath", () => {
  it("returns the valid next path, otherwise the role's home", () => {
    assert.equal(postLoginPath("admin", "/admin/profile"), "/admin/profile");
    assert.equal(postLoginPath("admin", "/teacher"), "/admin");
    assert.equal(postLoginPath("teacher", "https://evil.example"), "/teacher");
    assert.equal(postLoginPath("student", null), "/student");
  });
});

describe("needsProfile", () => {
  it("is true only where a role decision is needed", () => {
    assert.equal(needsProfile("/"), true);
    assert.equal(needsProfile("/login"), true);
    assert.equal(needsProfile("/admin/profile"), true);
    assert.equal(needsProfile("/some-public-page"), false);
  });
});

describe("decideAccess", () => {
  it("sends signed-out visitors of a protected area to login, remembering the path", () => {
    assert.deepEqual(
      decideAccess({ pathname: "/admin", authenticated: false, profile: null }),
      { type: "login", next: "/admin" },
    );
    assert.deepEqual(
      decideAccess({
        pathname: "/teacher/marks",
        search: "?exam=1",
        authenticated: false,
        profile: null,
      }),
      { type: "login", next: "/teacher/marks?exam=1" },
    );
  });

  it("lets signed-out visitors see the login page and unknown public pages", () => {
    assert.deepEqual(
      decideAccess({ pathname: "/login", authenticated: false, profile: null }),
      { type: "allow" },
    );
    assert.deepEqual(
      decideAccess({ pathname: "/anything", authenticated: false, profile: null }),
      { type: "allow" },
    );
  });

  it("lets each role into its own area", () => {
    assert.deepEqual(decideAccess({ pathname: "/admin", authenticated: true, profile: admin }), { type: "allow" });
    assert.deepEqual(decideAccess({ pathname: "/teacher/profile", authenticated: true, profile: teacher }), { type: "allow" });
    assert.deepEqual(decideAccess({ pathname: "/student", authenticated: true, profile: student }), { type: "allow" });
  });

  it("sends a user who opens another role's area to their own dashboard", () => {
    assert.deepEqual(decideAccess({ pathname: "/admin", authenticated: true, profile: teacher }), { type: "home", to: "/teacher" });
    assert.deepEqual(decideAccess({ pathname: "/admin/profile", authenticated: true, profile: student }), { type: "home", to: "/student" });
    assert.deepEqual(decideAccess({ pathname: "/student", authenticated: true, profile: admin }), { type: "home", to: "/admin" });
    assert.deepEqual(decideAccess({ pathname: "/teacher", authenticated: true, profile: student }), { type: "home", to: "/student" });
  });

  it("sends signed-in users away from the login page and the root", () => {
    assert.deepEqual(decideAccess({ pathname: "/login", authenticated: true, profile: student }), { type: "home", to: "/student" });
    assert.deepEqual(decideAccess({ pathname: "/", authenticated: true, profile: admin }), { type: "home", to: "/admin" });
  });

  it("denies deactivated users and users without a profile", () => {
    assert.deepEqual(
      decideAccess({ pathname: "/admin", authenticated: true, profile: { role: "admin", is_active: false } }),
      { type: "deny", reason: "inactive" },
    );
    assert.deepEqual(
      decideAccess({ pathname: "/student", authenticated: true, profile: null }),
      { type: "deny", reason: "no_profile" },
    );
    // A deactivated user must not be bounced off the login page in a loop.
    assert.deepEqual(
      decideAccess({ pathname: "/login", authenticated: true, profile: { role: "student", is_active: false } }),
      { type: "deny", reason: "inactive" },
    );
  });

  it("reports an unavailable database without ending the session", () => {
    assert.deepEqual(
      decideAccess({ pathname: "/admin", authenticated: true, profile: null, profileLookupFailed: true }),
      { type: "unavailable" },
    );
  });
});

describe("portal selection", () => {
  it("accepts the three portals and defaults to student", () => {
    assert.equal(parsePortal("admin"), "admin");
    assert.equal(parsePortal("teacher"), "teacher");
    assert.equal(parsePortal("student"), "student");
    assert.equal(parsePortal("root"), "student");
    assert.equal(parsePortal(null), "student");
  });
  it("preselects the portal a next path belongs to", () => {
    assert.equal(portalFromNext("/admin/profile"), "admin");
    assert.equal(portalFromNext("/teacher"), "teacher");
    assert.equal(portalFromNext("/elsewhere"), null);
    assert.equal(portalFromNext(undefined), null);
  });
});
