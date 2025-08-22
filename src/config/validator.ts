import Ajv, { ValidateFunction } from 'ajv';
import fs from 'fs';
import path from 'path';
import { QwenSettings } from '../types/index.js';

// 导入 schema
const schema = JSON.parse(fs.readFileSync(path.join(__dirname, 'schema.json'), 'utf-8'));

class SchemaValidator {
  private ajv: Ajv;
  private validateFn: ValidateFunction | null = null;

  constructor() {
    this.ajv = new Ajv({ allErrors: true });
  }

  public validate(config: any): config is QwenSettings {
    if (!this.validateFn) {
      this.validateFn = this.ajv.compile(schema);
    }
    
    const valid = this.validateFn(config);
    if (!valid) {
      // 可以通过 this.validateFn.errors 获取详细错误信息
      console.error('Schema validation failed:', this.validateFn.errors);
    }
    return valid;
  }
  
  public getErrors(): any[] | null | undefined {
    return this.validateFn?.errors;
  }
}

export default SchemaValidator;