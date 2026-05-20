/**
 * @fileoverview PermissionEngine – role-based access control for capabilities.
 *
 * Supports:
 *  - simple role → permissions mapping
 *  - wildcard permissions  (e.g. "customer.*")
 *  - custom authorize hook for complex rules
 */

export class PermissionEngine {
  /**
   * @param {Object}   opts
   * @param {Object}   [opts.roles={}]       { roleName: ["perm1", "perm2", ...] }
   * @param {boolean}  [opts.allowAll=false]  bypass all checks (dev mode)
   * @param {Function} [opts.customAuthorize]  async (user, capability, action, ctx) => bool
   */
  constructor(opts = {}) {
    this._roles           = opts.roles ?? {};
    this._allowAll        = opts.allowAll ?? false;
    this._customAuthorize = opts.customAuthorize ?? null;
  }

  /**
   * Add or update a role's permissions
   * @param {string}   roleName
   * @param {string[]} permissions
   */
  defineRole(roleName, permissions) {
    this._roles[roleName] = permissions;
    return this;
  }

  /**
   * Add permissions to an existing role
   * @param {string}   roleName
   * @param {string[]} permissions
   */
  grantPermissions(roleName, permissions) {
    if (!this._roles[roleName]) this._roles[roleName] = [];
    this._roles[roleName].push(...permissions);
    return this;
  }

  /**
   * Check authorization
   * @param {Object}   ctx              SessionContext
   * @param {Object}   capability       Capability object
   * @returns {Promise<boolean>}
   */
  async authorize(ctx, capability) {
    if (this._allowAll) return true;
    if (!capability.permissions || capability.permissions.length === 0) return true;

    // Custom override
    if (this._customAuthorize) {
      return this._customAuthorize(ctx, capability);
    }

    const userRoles = ctx.roles ?? ['guest'];
    const userPerms = this._resolvePermissions(userRoles);

    return capability.permissions.every(required =>
      this._hasPermission(userPerms, required)
    );
  }

  // ─── private ───────────────────────────────────────────────────────────────

  _resolvePermissions(roles) {
    const perms = new Set();
    for (const role of roles) {
      const rolePerms = this._roles[role] ?? [];
      for (const p of rolePerms) perms.add(p);
    }
    return perms;
  }

  _hasPermission(userPerms, required) {
    if (userPerms.has(required))  return true;
    if (userPerms.has('*'))        return true;
    // Wildcard: user has "customer.*" and required is "customer.read"
    const prefix = required.split('.').slice(0, -1).join('.') + '.*';
    return userPerms.has(prefix);
  }
}
