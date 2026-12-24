/* ============================================================
 * 官渡切片 · core/errors.js
 * 内核统一错误类型：带稳定 code，界面层按 code 出文案，不看 message 猜。
 * ============================================================ */

export class CoreError extends Error {
  /**
   * @param {string} code 稳定错误码（见各模块注释）
   * @param {string} message 开发者可读说明（中文）
   * @param {object} [detail] 附加上下文（entity id 等）
   */
  constructor(code, message, detail = undefined) {
    super(message);
    this.name = 'CoreError';
    this.code = code;
    if (detail !== undefined) this.detail = detail;
  }
}

export default CoreError;
