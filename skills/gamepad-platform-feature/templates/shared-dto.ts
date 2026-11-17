/**
 * Feature DTOs crossing Client <-> Worker API boundary
 */

export interface ExampleFeatureRequestDTO {
  param: string;
  idempotencyKey?: string;
}

export interface ExampleFeatureResponseDTO {
  success: boolean;
  data: Record<string, unknown>;
  idempotent?: boolean;
}
