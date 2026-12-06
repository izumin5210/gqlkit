import path from "node:path";
import {
  type ConstArgumentNode,
  type ConstDirectiveNode,
  type ConstObjectFieldNode,
  type ConstValueNode,
  type DefinitionNode,
  type DirectiveDefinitionNode,
  type DocumentNode,
  type EnumTypeDefinitionNode,
  type EnumValueDefinitionNode,
  type FieldDefinitionNode,
  type InputObjectTypeDefinitionNode,
  type InputValueDefinitionNode,
  type InterfaceTypeDefinitionNode,
  type InterfaceTypeExtensionNode,
  Kind,
  type ListTypeNode,
  type NamedTypeNode,
  type NameNode,
  type NonNullTypeNode,
  type ObjectTypeDefinitionNode,
  type ObjectTypeExtensionNode,
  type ScalarTypeDefinitionNode,
  type StringValueNode,
  type TypeNode,
  type UnionTypeDefinitionNode,
} from "graphql";
import {
  APOLLO_FEDERATION_DIRECTIVES,
  type DeprecationInfo,
  type DirectiveArgument,
  type DirectiveArgumentValue,
  type DirectiveInfo,
  type EnumValueInfo,
  type FieldInfo,
  type GraphQLFieldType,
} from "../../core/index.js";
import type { GraphQLInputValue } from "../../resolver-extractor/index.js";
import type { DirectiveDefinitionInfo } from "../../shared/directive-definition-extractor.js";
import { toPosixPath } from "../../shared/index.js";
import type {
  BaseType,
  ExtensionField,
  InputType,
  IntegratedResult,
  IntegratedTypeExtension,
} from "../integrator/result-integrator.js";

export interface BuildDocumentOptions {
  readonly sourceRoot: string | null;
}

interface AppendSourceLocationParams {
  readonly description: string | null;
  readonly sourceFile: string | null;
  readonly sourceRoot: string | null;
}

/**
 * Relative paths of source files from the last source root. Every field
 * names its file, and resolving paths is a large part of building the
 * document of a large schema.
 */
let relativeSourcePaths: {
  readonly sourceRoot: string;
  readonly paths: Map<string, string>;
} | null = null;

function relativeSourcePath(sourceRoot: string, sourceFile: string): string {
  if (relativeSourcePaths?.sourceRoot !== sourceRoot) {
    relativeSourcePaths = { sourceRoot, paths: new Map() };
  }
  let relativePath = relativeSourcePaths.paths.get(sourceFile);
  if (relativePath === undefined) {
    relativePath = toPosixPath(path.relative(sourceRoot, sourceFile));
    relativeSourcePaths.paths.set(sourceFile, relativePath);
  }
  return relativePath;
}

function appendSourceLocation(
  params: AppendSourceLocationParams,
): string | null {
  const { description, sourceFile, sourceRoot } = params;
  if (!sourceRoot || !sourceFile) {
    return description;
  }

  const sourceLocation = `Defined in: ${relativeSourcePath(sourceRoot, sourceFile)}`;

  if (description) {
    return `${description}\n\n${sourceLocation}`;
  }
  return sourceLocation;
}

function buildNameNode(value: string): NameNode {
  return {
    kind: Kind.NAME,
    value,
  };
}

function buildStringValueNode(value: string): StringValueNode {
  return {
    kind: Kind.STRING,
    value,
    block: true,
  };
}

const DEFAULT_DEPRECATION_REASON = "No longer supported";

/**
 * GraphQL allows `@deprecated` only on fields, arguments, input fields, and
 * enum values, so a deprecated type states its deprecation in its description
 * and passes it to its members instead.
 */
function appendDeprecationNote(
  description: string | null,
  deprecated: DeprecationInfo | null,
): string | null {
  if (!deprecated) {
    return description;
  }
  const note = `Deprecated: ${deprecated.reason ?? DEFAULT_DEPRECATION_REASON}`;
  return description ? `${description}\n\n${note}` : note;
}

function buildDeprecatedDirective(
  deprecated: DeprecationInfo,
): ConstDirectiveNode {
  const reason = deprecated.reason ?? DEFAULT_DEPRECATION_REASON;

  return {
    kind: Kind.DIRECTIVE,
    name: buildNameNode("deprecated"),
    arguments: [
      {
        kind: Kind.ARGUMENT,
        name: buildNameNode("reason"),
        value: buildStringValueNode(reason),
      },
    ],
  };
}

function buildOneOfDirective(): ConstDirectiveNode {
  return {
    kind: Kind.DIRECTIVE,
    name: buildNameNode("oneOf"),
  };
}

function buildDirectiveArgumentValue(
  value: DirectiveArgumentValue,
  expectedTypeName: string | null,
): ConstValueNode {
  switch (value.kind) {
    case "string":
      return {
        kind: Kind.STRING,
        value: value.value,
      };
    case "number":
      return Number.isInteger(value.value)
        ? { kind: Kind.INT, value: String(value.value) }
        : { kind: Kind.FLOAT, value: String(value.value) };
    case "boolean":
      return {
        kind: Kind.BOOLEAN,
        value: value.value,
      };
    case "null":
      return {
        kind: Kind.NULL,
      };
    case "enum":
      // If the expected type is String, output as string literal with quotes
      if (expectedTypeName === "String") {
        return {
          kind: Kind.STRING,
          value: value.value,
        };
      }
      return {
        kind: Kind.ENUM,
        value: value.value,
      };
    case "list":
      return {
        kind: Kind.LIST,
        values: value.values.map((v) =>
          buildDirectiveArgumentValue(v, expectedTypeName),
        ),
      };
    case "object":
      return {
        kind: Kind.OBJECT,
        fields: value.fields.map((f): ConstObjectFieldNode => ({
          kind: Kind.OBJECT_FIELD,
          name: buildNameNode(f.name),
          value: buildDirectiveArgumentValue(f.value, null),
        })),
      };
  }
}

function buildDirectiveArgument(
  arg: DirectiveArgument,
  expectedTypeName: string | null,
): ConstArgumentNode {
  return {
    kind: Kind.ARGUMENT,
    name: buildNameNode(arg.name),
    value: buildDirectiveArgumentValue(arg.value, expectedTypeName),
  };
}

function buildCustomDirective(
  directive: DirectiveInfo,
  directiveDefMap: Map<string, DirectiveDefinitionInfo> | null,
): ConstDirectiveNode {
  const argTypeMap = new Map<string, string>();
  if (directive.federation !== null) {
    // A key such as `Key<"SKU">` reads as an enum value; the federation
    // spec, not a user definition, says that `fields` is a string.
    const spec = APOLLO_FEDERATION_DIRECTIVES[directive.federation];
    for (const argName of spec.stringArguments) {
      argTypeMap.set(argName, "String");
    }
  } else {
    const def = directiveDefMap?.get(directive.name);
    for (const argDef of def?.args ?? []) {
      argTypeMap.set(argDef.name, argDef.type.typeName);
    }
  }

  const args = directive.args.map((arg) =>
    buildDirectiveArgument(arg, argTypeMap.get(arg.name) ?? null),
  );

  return {
    kind: Kind.DIRECTIVE,
    name: buildNameNode(directive.name),
    ...(args.length > 0 ? { arguments: args } : {}),
  };
}

interface BuildDirectivesParams {
  readonly directives: ReadonlyArray<DirectiveInfo> | null;
  readonly deprecated: DeprecationInfo | null;
  readonly directiveDefMap: Map<string, DirectiveDefinitionInfo> | null;
}

function buildDirectives(params: BuildDirectivesParams): ConstDirectiveNode[] {
  const { directives, deprecated, directiveDefMap } = params;
  const result: ConstDirectiveNode[] = [];

  if (deprecated) {
    result.push(buildDeprecatedDirective(deprecated));
  }

  if (directives) {
    for (const directive of directives) {
      result.push(buildCustomDirective(directive, directiveDefMap));
    }
  }

  return result;
}

function buildNamedTypeNode(typeName: string): NamedTypeNode {
  return {
    kind: Kind.NAMED_TYPE,
    name: buildNameNode(typeName),
  };
}

function buildListTypeNode(
  innerType: NamedTypeNode | NonNullTypeNode | ListTypeNode,
): ListTypeNode {
  return {
    kind: Kind.LIST_TYPE,
    type: innerType,
  };
}

function buildNonNullTypeNode(
  innerType: NamedTypeNode | ListTypeNode,
): NonNullTypeNode {
  return {
    kind: Kind.NON_NULL_TYPE,
    type: innerType,
  };
}

function buildFieldTypeNode(fieldType: GraphQLFieldType): TypeNode {
  const { typeName, nullable, list, listItemNullable, innerListNullables } =
    fieldType;

  if (list) {
    const namedType = buildNamedTypeNode(typeName);

    let itemType: NamedTypeNode | NonNullTypeNode | ListTypeNode =
      listItemNullable === true ? namedType : buildNonNullTypeNode(namedType);

    // Wraps from the innermost list outwards.
    for (let i = innerListNullables.length - 1; i >= 0; i--) {
      const innerListType = buildListTypeNode(itemType);
      itemType = innerListNullables[i]
        ? innerListType
        : buildNonNullTypeNode(innerListType);
    }

    const listType = buildListTypeNode(itemType);

    return nullable ? listType : buildNonNullTypeNode(listType);
  }

  const namedType = buildNamedTypeNode(typeName);
  return nullable ? namedType : buildNonNullTypeNode(namedType);
}

function buildInputValueDefinitionNode(
  inputValue: GraphQLInputValue,
  directiveDefMap: Map<string, DirectiveDefinitionInfo> | null,
): InputValueDefinitionNode {
  const directives = buildDirectives({
    directives: inputValue.directives,
    deprecated: inputValue.deprecated,
    directiveDefMap,
  });

  return {
    kind: Kind.INPUT_VALUE_DEFINITION,
    name: buildNameNode(inputValue.name),
    type: buildFieldTypeNode(inputValue.type),
    ...(inputValue.description
      ? { description: buildStringValueNode(inputValue.description) }
      : {}),
    ...(inputValue.defaultValue
      ? {
          defaultValue: buildDirectiveArgumentValue(
            inputValue.defaultValue,
            null,
          ),
        }
      : {}),
    ...(directives.length > 0 ? { directives } : {}),
  };
}

function sortByName<T extends { name: string }>(items: ReadonlyArray<T>): T[] {
  return [...items].sort((a, b) => a.name.localeCompare(b.name));
}

interface BuildBaseFieldDefinitionNodeParams {
  readonly field: FieldInfo;
  readonly typeDeprecation: DeprecationInfo | null;
  readonly directiveDefMap: Map<string, DirectiveDefinitionInfo> | null;
}

function buildBaseFieldDefinitionNode(
  params: BuildBaseFieldDefinitionNodeParams,
): FieldDefinitionNode {
  const { field, typeDeprecation, directiveDefMap } = params;
  const directives = buildDirectives({
    directives: field.directives,
    deprecated: field.deprecated ?? typeDeprecation,
    directiveDefMap,
  });

  return {
    kind: Kind.FIELD_DEFINITION,
    name: buildNameNode(field.name),
    type: buildFieldTypeNode(field.type),
    ...(field.description
      ? { description: buildStringValueNode(field.description) }
      : {}),
    ...(directives.length > 0 ? { directives } : {}),
  };
}

interface BuildFieldDefinitionNodeParams {
  readonly field: ExtensionField;
  readonly typeDeprecation: DeprecationInfo | null;
  readonly sourceRoot: string | null;
  readonly directiveDefMap: Map<string, DirectiveDefinitionInfo> | null;
}

function buildFieldDefinitionNode(
  params: BuildFieldDefinitionNodeParams,
): FieldDefinitionNode {
  const { field, typeDeprecation, sourceRoot, directiveDefMap } = params;
  const directives = buildDirectives({
    directives: field.directives,
    deprecated: field.deprecated ?? typeDeprecation,
    directiveDefMap,
  });

  const args = field.args?.map((arg) =>
    buildInputValueDefinitionNode(arg, directiveDefMap),
  );

  const description = appendSourceLocation({
    description: field.description,
    sourceFile: field.resolverSourceFile,
    sourceRoot,
  });

  return {
    kind: Kind.FIELD_DEFINITION,
    name: buildNameNode(field.name),
    ...(args && args.length > 0 ? { arguments: args } : {}),
    type: buildFieldTypeNode(field.type),
    ...(description ? { description: buildStringValueNode(description) } : {}),
    ...(directives.length > 0 ? { directives } : {}),
  };
}

interface BuildTypeDefinitionNodeParams {
  readonly baseType: BaseType;
  readonly kind:
    | typeof Kind.OBJECT_TYPE_DEFINITION
    | typeof Kind.INTERFACE_TYPE_DEFINITION;
  readonly sourceRoot: string | null;
  readonly directiveDefMap: Map<string, DirectiveDefinitionInfo> | null;
}

function buildTypeDefinitionNode(
  params: BuildTypeDefinitionNodeParams,
): ObjectTypeDefinitionNode | InterfaceTypeDefinitionNode {
  const { baseType, kind, sourceRoot, directiveDefMap } = params;
  const sortedFields = baseType.fields ? sortByName(baseType.fields) : [];
  const directives = buildDirectives({
    directives: baseType.directives,
    deprecated: null,
    directiveDefMap,
  });

  const description = appendSourceLocation({
    description: appendDeprecationNote(
      baseType.description,
      baseType.deprecated,
    ),
    sourceFile: baseType.sourceFile,
    sourceRoot,
  });

  const interfaces =
    baseType.implementedInterfaces && baseType.implementedInterfaces.length > 0
      ? [...baseType.implementedInterfaces]
          .sort((a, b) => a.localeCompare(b))
          .map(buildNamedTypeNode)
      : undefined;

  return {
    kind,
    name: buildNameNode(baseType.name),
    fields: sortedFields.map((field) =>
      buildBaseFieldDefinitionNode({
        field,
        typeDeprecation: baseType.deprecated,
        directiveDefMap,
      }),
    ),
    ...(description ? { description: buildStringValueNode(description) } : {}),
    ...(directives.length > 0 ? { directives } : {}),
    ...(interfaces ? { interfaces } : {}),
  } as ObjectTypeDefinitionNode | InterfaceTypeDefinitionNode;
}

function buildUnionTypeDefinitionNode(
  baseType: BaseType,
  sourceRoot: string | null,
): UnionTypeDefinitionNode {
  const sortedMembers = baseType.unionMembers
    ? [...baseType.unionMembers].sort((a, b) => a.localeCompare(b))
    : [];

  const description = appendSourceLocation({
    description: appendDeprecationNote(
      baseType.description,
      baseType.deprecated,
    ),
    sourceFile: baseType.sourceFile,
    sourceRoot,
  });

  return {
    kind: Kind.UNION_TYPE_DEFINITION,
    name: buildNameNode(baseType.name),
    types: sortedMembers.map(buildNamedTypeNode),
    ...(description ? { description: buildStringValueNode(description) } : {}),
  };
}

function buildEnumValueDefinitionNode(
  value: EnumValueInfo,
  typeDeprecation: DeprecationInfo | null,
): EnumValueDefinitionNode {
  const directives: ConstDirectiveNode[] = [];
  const deprecated = value.deprecated ?? typeDeprecation;
  if (deprecated) {
    directives.push(buildDeprecatedDirective(deprecated));
  }

  return {
    kind: Kind.ENUM_VALUE_DEFINITION,
    name: buildNameNode(value.name),
    ...(value.description
      ? { description: buildStringValueNode(value.description) }
      : {}),
    ...(directives.length > 0 ? { directives } : {}),
  };
}

interface BuildEnumTypeDefinitionNodeParams {
  readonly baseType: BaseType;
  readonly sourceRoot: string | null;
  readonly directiveDefMap: Map<string, DirectiveDefinitionInfo> | null;
}

function buildEnumTypeDefinitionNode(
  params: BuildEnumTypeDefinitionNodeParams,
): EnumTypeDefinitionNode {
  const { baseType, sourceRoot, directiveDefMap } = params;
  const enumValues = baseType.enumValues ?? [];

  const directives = buildDirectives({
    directives: baseType.directives,
    deprecated: null,
    directiveDefMap,
  });

  const description = appendSourceLocation({
    description: appendDeprecationNote(
      baseType.description,
      baseType.deprecated,
    ),
    sourceFile: baseType.sourceFile,
    sourceRoot,
  });

  return {
    kind: Kind.ENUM_TYPE_DEFINITION,
    name: buildNameNode(baseType.name),
    values: enumValues.map((value) =>
      buildEnumValueDefinitionNode(value, baseType.deprecated),
    ),
    ...(description ? { description: buildStringValueNode(description) } : {}),
    ...(directives.length > 0 ? { directives } : {}),
  };
}

function buildScalarTypeDefinitionNode(
  name: string,
  description: string | null,
): ScalarTypeDefinitionNode {
  return {
    kind: Kind.SCALAR_TYPE_DEFINITION,
    name: buildNameNode(name),
    ...(description ? { description: buildStringValueNode(description) } : {}),
  };
}

interface BuildInputFieldDefinitionNodeParams {
  readonly field: FieldInfo;
  readonly typeDeprecation: DeprecationInfo | null;
  readonly directiveDefMap: Map<string, DirectiveDefinitionInfo> | null;
}

function buildInputFieldDefinitionNode(
  params: BuildInputFieldDefinitionNodeParams,
): InputValueDefinitionNode {
  const { field, typeDeprecation, directiveDefMap } = params;
  // GraphQL rejects deprecating a required input field, so only optional ones
  // take the deprecation of their type.
  const isRequired = !field.type.nullable && !field.defaultValue;
  const directives = buildDirectives({
    directives: field.directives,
    deprecated: field.deprecated ?? (isRequired ? null : typeDeprecation),
    directiveDefMap,
  });

  return {
    kind: Kind.INPUT_VALUE_DEFINITION,
    name: buildNameNode(field.name),
    type: buildFieldTypeNode(field.type),
    ...(field.description
      ? { description: buildStringValueNode(field.description) }
      : {}),
    ...(field.defaultValue
      ? { defaultValue: buildDirectiveArgumentValue(field.defaultValue, null) }
      : {}),
    ...(directives.length > 0 ? { directives } : {}),
  };
}

interface BuildInputObjectTypeDefinitionNodeParams {
  readonly inputType: InputType;
  readonly sourceRoot: string | null;
  readonly directiveDefMap: Map<string, DirectiveDefinitionInfo> | null;
}

function buildInputObjectTypeDefinitionNode(
  params: BuildInputObjectTypeDefinitionNodeParams,
): InputObjectTypeDefinitionNode {
  const { inputType, sourceRoot, directiveDefMap } = params;
  const sortedFields = sortByName(inputType.fields);

  const description = appendSourceLocation({
    description: appendDeprecationNote(
      inputType.description,
      inputType.deprecated,
    ),
    sourceFile: inputType.sourceFile,
    sourceRoot,
  });

  const directives: ConstDirectiveNode[] = buildDirectives({
    directives: inputType.directives,
    deprecated: null,
    directiveDefMap,
  });
  if (inputType.isOneOf) {
    directives.push(buildOneOfDirective());
  }

  return {
    kind: Kind.INPUT_OBJECT_TYPE_DEFINITION,
    name: buildNameNode(inputType.name),
    fields: sortedFields.map((field) =>
      buildInputFieldDefinitionNode({
        field,
        typeDeprecation: inputType.deprecated,
        directiveDefMap,
      }),
    ),
    ...(description ? { description: buildStringValueNode(description) } : {}),
    ...(directives.length > 0 ? { directives } : {}),
  };
}

interface BuildTypeExtensionNodeParams {
  readonly typeExtension: IntegratedTypeExtension;
  readonly typeDeprecation: DeprecationInfo | null;
  readonly sourceRoot: string | null;
  readonly directiveDefMap: Map<string, DirectiveDefinitionInfo> | null;
}

function buildObjectTypeExtensionNode(
  params: BuildTypeExtensionNodeParams,
): ObjectTypeExtensionNode {
  const { typeExtension, typeDeprecation, sourceRoot, directiveDefMap } =
    params;
  const sortedFields = sortByName(typeExtension.fields);
  return {
    kind: Kind.OBJECT_TYPE_EXTENSION,
    name: buildNameNode(typeExtension.targetTypeName),
    fields: sortedFields.map((field) =>
      buildFieldDefinitionNode({
        field,
        typeDeprecation,
        sourceRoot,
        directiveDefMap,
      }),
    ),
  };
}

function buildInterfaceTypeExtensionNode(
  params: BuildTypeExtensionNodeParams,
): InterfaceTypeExtensionNode {
  const { typeExtension, typeDeprecation, sourceRoot, directiveDefMap } =
    params;
  const sortedFields = sortByName(typeExtension.fields);
  return {
    kind: Kind.INTERFACE_TYPE_EXTENSION,
    name: buildNameNode(typeExtension.targetTypeName),
    fields: sortedFields.map((field) =>
      buildFieldDefinitionNode({
        field,
        typeDeprecation,
        sourceRoot,
        directiveDefMap,
      }),
    ),
  };
}

function buildDirectiveDefinitionNode(
  directiveDef: DirectiveDefinitionInfo,
): DirectiveDefinitionNode {
  const sortedArgs = [...directiveDef.args].sort((a, b) =>
    a.name.localeCompare(b.name),
  );

  const args: InputValueDefinitionNode[] = sortedArgs.map((arg) => ({
    kind: Kind.INPUT_VALUE_DEFINITION,
    name: buildNameNode(arg.name),
    type: buildFieldTypeNode(arg.type),
    ...(arg.description
      ? { description: buildStringValueNode(arg.description) }
      : {}),
  }));

  const sortedLocations = [...directiveDef.locations].sort((a, b) =>
    a.localeCompare(b),
  );

  return {
    kind: Kind.DIRECTIVE_DEFINITION,
    name: buildNameNode(directiveDef.name),
    repeatable: false,
    locations: sortedLocations.map(buildNameNode),
    ...(args.length > 0 ? { arguments: args } : {}),
    ...(directiveDef.description
      ? { description: buildStringValueNode(directiveDef.description) }
      : {}),
  };
}

export function buildDocumentNode(
  integratedResult: IntegratedResult,
  options: BuildDocumentOptions,
): DocumentNode {
  const sourceRoot = options.sourceRoot;
  const definitions: DefinitionNode[] = [];

  // Aliases of federation directives define no directive of their own.
  const userDirectiveDefinitions = (
    integratedResult.directiveDefinitions ?? []
  ).filter((def) => def.federation === null);

  // Build directive definition map for argument type lookup
  const directiveDefMap = new Map<string, DirectiveDefinitionInfo>();
  for (const def of userDirectiveDefinitions) {
    directiveDefMap.set(def.name, def);
  }

  {
    const sortedDirectives = [...userDirectiveDefinitions].sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    for (const directiveDef of sortedDirectives) {
      definitions.push(buildDirectiveDefinitionNode(directiveDef));
    }
  }

  if (integratedResult.customScalars) {
    const sortedScalars = [...integratedResult.customScalars].sort((a, b) =>
      a.scalarName.localeCompare(b.scalarName),
    );
    for (const scalar of sortedScalars) {
      definitions.push(
        buildScalarTypeDefinitionNode(scalar.scalarName, scalar.description),
      );
    }
  }

  const sortedBaseTypes = [...integratedResult.baseTypes].sort((a, b) =>
    a.name.localeCompare(b.name),
  );

  for (const baseType of sortedBaseTypes) {
    if (baseType.kind === "Interface") {
      definitions.push(
        buildTypeDefinitionNode({
          baseType,
          kind: Kind.INTERFACE_TYPE_DEFINITION,
          sourceRoot,
          directiveDefMap,
        }),
      );
    } else if (baseType.kind === "Object") {
      definitions.push(
        buildTypeDefinitionNode({
          baseType,
          kind: Kind.OBJECT_TYPE_DEFINITION,
          sourceRoot,
          directiveDefMap,
        }),
      );
    } else if (baseType.kind === "Union") {
      definitions.push(buildUnionTypeDefinitionNode(baseType, sourceRoot));
    } else if (baseType.kind === "Enum") {
      definitions.push(
        buildEnumTypeDefinitionNode({ baseType, sourceRoot, directiveDefMap }),
      );
    }
  }

  const sortedInputTypes = [...integratedResult.inputTypes].sort((a, b) =>
    a.name.localeCompare(b.name),
  );

  for (const inputType of sortedInputTypes) {
    definitions.push(
      buildInputObjectTypeDefinitionNode({
        inputType,
        sourceRoot,
        directiveDefMap,
      }),
    );
  }

  const interfaceTypeNames = new Set(
    integratedResult.baseTypes
      .filter((t) => t.kind === "Interface")
      .map((t) => t.name),
  );

  const sortedExtensions = [...integratedResult.typeExtensions].sort((a, b) =>
    a.targetTypeName.localeCompare(b.targetTypeName),
  );

  const typeDeprecations = new Map<string, DeprecationInfo>();
  for (const baseType of integratedResult.baseTypes) {
    if (baseType.deprecated) {
      typeDeprecations.set(baseType.name, baseType.deprecated);
    }
  }

  for (const ext of sortedExtensions) {
    const typeDeprecation = typeDeprecations.get(ext.targetTypeName) ?? null;
    if (interfaceTypeNames.has(ext.targetTypeName)) {
      definitions.push(
        buildInterfaceTypeExtensionNode({
          typeExtension: ext,
          typeDeprecation,
          sourceRoot,
          directiveDefMap,
        }),
      );
    } else {
      definitions.push(
        buildObjectTypeExtensionNode({
          typeExtension: ext,
          typeDeprecation,
          sourceRoot,
          directiveDefMap,
        }),
      );
    }
  }

  return {
    kind: Kind.DOCUMENT,
    definitions,
  };
}
