## MODIFIED Requirements

### Requirement: DAG scheduler SHALL respect max_concurrency
The DAG execution engine SHALL execute multiple nodes concurrently up to the configured `max_concurrency` limit. When multiple nodes are ready and the concurrency limit has not been reached, the scheduler SHALL start them in parallel rather than sequentially.

#### Scenario: Parallel execution with max_concurrency > 1
- **WHEN** a workflow has 3 independent nodes (no dependencies between them) and `max_concurrency` is set to 3
- **THEN** all 3 nodes SHALL be started simultaneously without waiting for each other to complete

#### Scenario: Concurrency limit is respected
- **WHEN** a workflow has 5 independent nodes and `max_concurrency` is set to 2
- **THEN** at most 2 nodes SHALL be running at any given time; the remaining nodes SHALL wait until a slot opens

#### Scenario: Default concurrency behavior
- **WHEN** a workflow does not specify `max_concurrency`
- **THEN** the default concurrency SHALL be applied and multiple ready nodes SHALL execute in parallel

### Requirement: Template substitution SHALL use `${{...}}` syntax
The template substitution engine SHALL use `${{nodes.<node_id>.output}}` for node output references and `${{params.<param_name>}}` for parameter references, consistent with the design specification.

#### Scenario: Node output reference substitution
- **WHEN** a node prompt contains `${{nodes.analyze.output}}`
- **THEN** the runtime SHALL replace it with the output of the node whose `id` is "analyze"

#### Scenario: Parameter reference substitution
- **WHEN** a node prompt contains `${{params.target_file}}`
- **THEN** the runtime SHALL replace it with the value of the `target_file` workflow parameter

#### Scenario: Mixed template references
- **WHEN** a node prompt contains both `${{nodes.analyze.output}}` and `${{params.target_file}}`
- **THEN** the runtime SHALL replace both references with their respective values

#### Scenario: Missing reference produces placeholder
- **WHEN** a node prompt contains `${{nodes.nonexistent.output}}`
- **THEN** the runtime SHALL replace it with an empty string or a clearly identifiable placeholder

### Requirement: Workflow node schema SHALL use discriminated union validation
The `WorkflowNodeSchema` SHALL use `z.discriminatedUnion("type", [...])` instead of `z.union([...])` to validate node types. This SHALL produce clear validation errors that reference the specific node type that failed, rather than enumerating all possible type errors.

#### Scenario: Invalid node type produces clear error
- **WHEN** a workflow YAML contains a node with `type: "invalid_type"`
- **THEN** the validation error SHALL clearly indicate that "invalid_type" is not a valid node type

#### Scenario: Valid node type passes validation
- **WHEN** a workflow YAML contains a node with `type: "agent"` and required agent fields
- **THEN** validation SHALL pass and the node SHALL be typed as an `AgentNode`

### Requirement: WorkflowNode type SHALL be inferred from schema
The `WorkflowNode` type SHALL be derived via `z.infer<typeof WorkflowNodeSchema>` to maintain type safety. It SHALL NOT use `z.ZodTypeAny` or result in `any` type. After discriminating on `node.type`, TypeScript SHALL automatically narrow to the corresponding concrete node type.

#### Scenario: Type narrowing after discrimination
- **WHEN** code checks `if (node.type === "agent")`
- **THEN** TypeScript SHALL narrow `node` to `AgentNode` with access to `agent`, `prompt`, and other agent-specific fields

#### Scenario: Type safety for downstream consumers
- **WHEN** a function accepts `WorkflowNode` as a parameter
- **THEN** the function body SHALL have full type safety without `any` casts

### Requirement: Type definitions SHALL use schema as single source of truth
Types derived from workflow YAML schema (nodes, workflow definition, index) SHALL be exported exclusively via `z.infer` from `schema.ts`. The `types.ts` module SHALL only contain runtime-specific types (enums, interfaces, utility types) that have no schema counterpart.

#### Scenario: No duplicate type definitions
- **WHEN** a developer modifies a Zod schema in `schema.ts`
- **THEN** the inferred TypeScript type SHALL automatically reflect the change without any manual updates in `types.ts`
