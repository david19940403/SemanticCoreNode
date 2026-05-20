especificación técnica del Core Semantic Framework en node, diseñada para ser:

embebible (mobile / edge / server)
multi-connector (Dolibarr, SAP, Odoo, etc.)
independiente de LLM
de bajo consumo de contexto
extensible por capacidades
🧠 Semantic Core Framework (Nodejs) – Especificación
1. Objetivo

Construir un núcleo semántico universal que convierte lenguaje humano en:

Natural Language → Intento Estructurado → Capacidad → Acción → Resultado

Sin exponer:

SQL
APIs internas
estructuras ERP
lógica de negocio
2. Principios de diseño
2.1 Stateless por defecto

El core no mantiene estado global obligatorio.

Estado opcional:

SessionContext
2.2 Semantic-first

El sistema NO opera con tablas ni endpoints.

Opera con:

domain + action + entities
2.3 Backend-agnostic

No depende de Dolibarr, SAP, etc.

Solo consume “Capabilities”.

2.4 Model-agnostic

Soporta:

LLM pequeño local
LLM remoto
fallback rules engine
3. Arquitectura del Core
+----------------------+
|   Transport Layer    |
| (HTTP / Telegram /  |
|  CLI / Mobile SDK)  |
+----------+-----------+
           ↓
+----------------------+
|   Semantic Engine    |
|  - Intent Parser     |
|  - Entity Extractor  |
|  - Context Resolver  |
+----------+-----------+
           ↓
+----------------------+
| Capability Router    |
| - mapping            |
| - permissions        |
+----------+-----------+
           ↓
+----------------------+
| Capability Executor  |
| (Business Logic API) |
+----------+-----------+
           ↓
+----------------------+
| System Connectors    |
| (ERP / DB / APIs)   |
+----------------------+
4. Componentes del Core (Node)
4.1 Core Types
type Intent struct {
    Domain  string            `json:"domain"`
    Action  string            `json:"action"`
    Target  string            `json:"target,omitempty"`
    Filters map[string]any    `json:"filters,omitempty"`
    RawText string            `json:"raw_text"`
}
type Entity struct {
    Type  string `json:"type"`
    Value string `json:"value"`
    ID    string `json:"id,omitempty"`
}
type SessionContext struct {
    UserID      string
    SessionID   string
    CurrentDomain string
    Memory      map[string]any
}
type CapabilityRequest struct {
    Name   string
    Params map[string]any
}
type CapabilityResponse struct {
    Data   map[string]any
    Status string
    Meta   map[string]any
}
4.2 Intent Parser Interface
type IntentParser interface {
    Parse(input string, ctx SessionContext) (*Intent, error)
}
Implementaciones posibles:
LLMParser (Gemma / Qwen / OpenAI)
RuleParser (fallback rápido)
HybridParser
4.3 Entity Resolver
type EntityResolver interface {
    Resolve(intent *Intent, ctx SessionContext) (*Intent, error)
}

Responsabilidades:

normalizar nombres
aliases
fuzzy matching
contexto previo
embeddings opcionales
4.4 Capability Registry
type Capability struct {
    Name        string
    Domain      string
    Actions     []string
    Permissions []string
}
type CapabilityRegistry interface {
    Find(domain, action string) (*Capability, error)
    List() []Capability
}
4.5 Capability Executor
type CapabilityExecutor interface {
    Execute(cap Capability, req CapabilityRequest, ctx SessionContext) (*CapabilityResponse, error)
}
4.6 Permission Engine
type PermissionEngine interface {
    Authorize(user string, capability string, action string) bool
}
4.7 Semantic Engine (Core Orchestrator)
type SemanticEngine interface {
    Process(input string, ctx SessionContext) (*CapabilityResponse, error)
}
5. Pipeline interno
INPUT TEXT
   ↓
IntentParser
   ↓
EntityResolver
   ↓
CapabilityRouter
   ↓
PermissionEngine
   ↓
CapabilityExecutor
   ↓
Response Formatter
6. Capability Model (clave del sistema)
Ejemplo:
{
  "name": "customer.summary",
  "domain": "customer",
  "actions": ["summary"],
  "permissions": ["customer.read"]
}
Ejemplo de ejecución:
{
  "name": "customer.summary",
  "params": {
    "customer": "Fredi"
  }
}
7. Connectors (Adapters externos)
type Connector interface {
    Name() string
    Execute(query string, params map[string]any) (any, error)
}
Ejemplo:
DolibarrConnector
traduce capability → SQL/API Dolibarr
SAPConnector
traduce capability → B1 Service Layer
8. Memory System (opcional pero clave)
type MemoryStore interface {
    Get(sessionID string) (map[string]any, error)
    Set(sessionID string, key string, value any) error
}
9. Response Normalizer
type ResponseFormatter interface {
    Format(resp CapabilityResponse, ctx SessionContext) (string, error)
}
10. Plugins System (extensión clave)
type Plugin interface {
    Name() string
    Init(core SemanticEngine) error
}
11. Minimal Core API (para librería Node)
engine := semantic.NewEngine(config)

ctx := semantic.SessionContext{
    UserID: "123",
}

resp, err := engine.Process("cuanto debe Fredi", ctx)
12. Diseño para Mobile / Embedded
Constraints:
sin reflexión pesada
sin dependencias grandes
memory pools opcionales
JSON streaming
zero-copy parsing opcional
13. Performance targets
operación	objetivo
intent parsing	< 20ms local
routing	< 1ms
capability execution	depende backend
total latency	< 200ms LAN
14. Extensibilidad clave

El sistema debe permitir:

agregar ERP sin tocar core
agregar LLM sin cambiar lógica
cambiar reglas sin recompilar
añadir intents dinámicos
15. Ejemplo completo
Input:
"como vamos con fredi"
Pipeline:
IntentParser
{
 "domain":"customer",
 "action":"summary",
 "target":"Fredi"
}
Resolver
{
 "target":"Fredi Apps SDRL"
}
Capability
customer.summary
Response
{
 "balance": 120000,
 "overdue": 3
}
Formatter
Fredi tiene 3 facturas vencidas por un total de L120,000.