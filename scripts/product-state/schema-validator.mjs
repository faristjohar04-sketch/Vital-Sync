// Dependency-free validator for the JSON Schema keywords used by this contract.
// Fail closed if a schema author adds an unsupported validation keyword.
const supported = new Set(["$schema", "$id", "$defs", "$ref", "title", "description", "type", "const", "enum", "required", "properties", "additionalProperties", "items", "minItems", "minProperties", "pattern", "format", "anyOf"]);

export function validateSchema(value, schema) {
  const visit = (item, rule, at) => {
    for (const key of Object.keys(rule)) {
      if (!supported.has(key)) throw new Error(`Unsupported schema keyword: ${key}`);
    }
    if (rule.$ref) {
      if (!rule.$ref.startsWith("#/")) throw new Error("Only local schema references supported");
      const target = rule.$ref.slice(2).split("/").reduce((node, key) => node?.[key], schema);
      if (!target) throw new Error("Unknown schema reference");
      visit(item, target, at);
    }
    if (rule.anyOf) {
      if (!rule.anyOf.some(branch => { try { visit(item, branch, at); return true; } catch { return false; } })) {
        throw new Error(`Schema alternatives failed: ${at}`);
      }
    }
    const type = item === null ? "null" : Array.isArray(item) ? "array" : typeof item;
    if (rule.type && ![rule.type].flat().some(t => t === type || (t === "integer" && Number.isInteger(item)))) {
      throw new Error(`Schema type mismatch: ${at}`);
    }
    if ("const" in rule && JSON.stringify(item) !== JSON.stringify(rule.const)) throw new Error(`Schema const mismatch: ${at}`);
    if (rule.enum && !rule.enum.includes(item)) throw new Error(`Schema enum mismatch: ${at}`);
    if (typeof item === "string") {
      if (rule.pattern && !new RegExp(rule.pattern).test(item)) throw new Error(`Schema pattern mismatch: ${at}`);
      if (rule.format === "date-time" && (!/^\d{4}-\d{2}-\d{2}T/.test(item) || !Number.isFinite(Date.parse(item)))) throw new Error(`Invalid timestamp: ${at}`);
    }
    if (Array.isArray(item)) {
      if (item.length < (rule.minItems ?? 0)) throw new Error(`Too few items: ${at}`);
      if (rule.items) item.forEach((entry, index) => visit(entry, rule.items, `${at}[${index}]`));
    } else if (item !== null && typeof item === "object") {
      if (Object.keys(item).length < (rule.minProperties ?? 0)) throw new Error(`Too few properties: ${at}`);
      for (const key of rule.required ?? []) {
        if (!Object.hasOwn(item, key)) throw new Error(`Missing required property: ${at}.${key}`);
      }
      for (const [key, entry] of Object.entries(item)) {
        if (rule.properties?.[key]) visit(entry, rule.properties[key], `${at}.${key}`);
        else if (rule.additionalProperties === false) throw new Error(`Unexpected property: ${at}.${key}`);
        else if (rule.additionalProperties && typeof rule.additionalProperties === "object") visit(entry, rule.additionalProperties, `${at}.${key}`);
      }
    }
  };
  visit(value, schema, "$");
  return true;
}
