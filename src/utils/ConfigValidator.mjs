/**
 * Config Validator
 * Validates config files against JSON schemas
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

class ConfigValidator {
    constructor() {
        this.schemasDir = path.join(__dirname, '../../config/schemas');
        this.errors = [];
    }

    /**
     * Validate a config object against a schema
     */
    validate(config, schemaName) {
        this.errors = [];

        const schemaPath = path.join(this.schemasDir, `${schemaName}.schema.json`);
        if (!fs.existsSync(schemaPath)) {
            this.errors.push(`Schema not found: ${schemaName}`);
            return false;
        }

        try {
            const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8'));
            return this._validateObject(config, schema, schemaName);
        } catch (e) {
            this.errors.push(`Schema parse error: ${e.message}`);
            return false;
        }
    }

    /**
     * Simple JSON schema validator (subset of spec)
     */
    _validateObject(obj, schema, path = 'root') {
        if (schema.type === 'object') {
            if (typeof obj !== 'object' || obj === null) {
                this.errors.push(`${path}: Expected object, got ${typeof obj}`);
                return false;
            }

            // Check required properties
            if (schema.required) {
                for (const req of schema.required) {
                    if (!(req in obj)) {
                        this.errors.push(`${path}: Missing required property '${req}'`);
                        return false;
                    }
                }
            }

            // Validate properties
            if (schema.properties) {
                for (const [key, value] of Object.entries(obj)) {
                    if (schema.properties[key]) {
                        if (!this._validateValue(value, schema.properties[key], `${path}.${key}`)) {
                            return false;
                        }
                    }
                }
            }

            // Validate pattern properties
            if (schema.patternProperties) {
                for (const [key, value] of Object.entries(obj)) {
                    for (const [pattern, propSchema] of Object.entries(schema.patternProperties)) {
                        if (new RegExp(pattern).test(key)) {
                            if (!this._validateValue(value, propSchema, `${path}.${key}`)) {
                                return false;
                            }
                        }
                    }
                }
            }
        }

        return true;
    }

    _validateValue(value, schema, path) {
        // Type check
        if (schema.type) {
            const actualType = Array.isArray(value) ? 'array' : typeof value;
            if (schema.type === 'integer' && typeof value === 'number') {
                if (!Number.isInteger(value)) {
                    this.errors.push(`${path}: Expected integer, got float`);
                    return false;
                }
            } else if (actualType !== schema.type) {
                this.errors.push(`${path}: Expected ${schema.type}, got ${actualType}`);
                return false;
            }
        }

        // Number constraints
        if (typeof value === 'number') {
            if (schema.minimum !== undefined && value < schema.minimum) {
                this.errors.push(`${path}: Value ${value} below minimum ${schema.minimum}`);
                return false;
            }
            if (schema.maximum !== undefined && value > schema.maximum) {
                this.errors.push(`${path}: Value ${value} above maximum ${schema.maximum}`);
                return false;
            }
        }

        // String constraints
        if (typeof value === 'string') {
            if (schema.pattern && !new RegExp(schema.pattern).test(value)) {
                this.errors.push(`${path}: Value '${value}' doesn't match pattern ${schema.pattern}`);
                return false;
            }
            if (schema.enum && !schema.enum.includes(value)) {
                this.errors.push(`${path}: Value '${value}' not in enum [${schema.enum.join(', ')}]`);
                return false;
            }
        }

        // Nested object
        if (schema.type === 'object' && typeof value === 'object') {
            return this._validateObject(value, schema, path);
        }

        return true;
    }

    getErrors() {
        return this.errors;
    }
}

export default ConfigValidator;
