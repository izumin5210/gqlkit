export type { CollectedTypesResult } from "./collector/result-collector.js";
export {
  type CollectedScalarType,
  type ConfigScalarMapping,
  mergeDescriptions,
  type ScalarMetadataInfo,
} from "./collector/scalar-collector.js";
export { convertToGraphQL } from "./converter/graphql-converter.js";
export {
  appendExtractedTypes,
  type ExtractTypesResult,
  extractTypes,
  finalizeTypeExtraction,
} from "./extract-types.js";
export type { DiscoveredTypeEntry } from "./extractor/field-type-resolver.js";
// Shared type-resolution engine (refactor-plan.md §3.2): resolver-extractor
// consumes this as a declared dependency of the facade, not a deep import.
export {
  type FieldTypeResolverContext,
  type FieldTypeResolverDiagnostic,
  type LocalTypeReference,
  resolveFieldType,
} from "./extractor/field-type-resolver.js";
// Shared field/argument-extraction engine (refactor-plan.md §1.2-D, Phase 5):
// resolver-extractor consumes this the same way it consumes `resolveFieldType`
// above, instead of maintaining its own diverged property-walking copy.
export {
  completeTypeExtraction,
  createDeclaredTypesExtraction,
  type DeclaredTypesExtraction,
  type ExtractionOptions,
  extractDeclaredTypes,
  extractFieldsFromType,
  extractLocalTypeReferences,
  extractTypesFromProgram,
} from "./extractor/type-extractor.js";
export {
  collectDeclaredTypeNames,
  collectTypeNameRegistrations,
  registerTypeNames,
  type TypeNameCollectionResult,
  type TypeNameRegistration,
} from "./extractor/type-name-collector.js";
export {
  buildScalarMappingTable,
  createRecordedScalarMappingTable,
  isScalarMappingTableUnread,
  type ScalarBaseTypeMappingTable,
} from "./mapper/scalar-base-type-mapper.js";

export type { ExtractedTypeInfo, GlobalTypeMapping } from "./types/index.js";
