import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import type {
  BankItem,
  DiagramSpec,
  DocBlock,
  DoubtEntry,
  McqQuestion,
  RoadmapStep,
  Track,
  WorkspaceSession,
} from '../src/types/workspace.js';

const MODEL_NAME = process.env.GEMINI_MODEL?.trim() || 'gemini-helium';

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

const TRACK_VALUES: Track[] = ['System Design', 'DevOps', 'C++', 'Java', 'General'];

export function normalizeTrack(value: unknown, fallbackText = ''): Track {
  if (typeof value === 'string') {
    const lower = value.toLowerCase().replace(/\s+/g, '');
    if (lower === 'systemdesign' || lower === 'system design') return 'System Design';
    if (lower === 'devops') return 'DevOps';
    if (lower === 'c++' || lower === 'cpp') return 'C++';
    if (lower === 'java') return 'Java';
  }
  return detectTrack(fallbackText);
}

export function detectTrack(text: string): Track {
  const t = text.toLowerCase();
  if (/system design|distributed system|load balancer|cache|sharding|cap theorem|microservice/.test(t)) {
    return 'System Design';
  }
  if (/devops|docker|kubernetes|terraform|ci\/cd|pipeline|deployment|container/.test(t)) {
    return 'DevOps';
  }
  if (/c\+\+|cpp|smart pointer|unique_ptr|raii|template|std::vector|cmake/.test(t)) {
    return 'C++';
  }
  if (/java|jvm|spring|jdk|garbage collection|hashmap|executorservice/.test(t)) {
    return 'Java';
  }
  return 'General';
}

// ---------------------------------------------------------------------------
// Track templates (deterministic fallback so the demo never fails offline)
// ---------------------------------------------------------------------------

interface TrackTemplate {
  title: string;
  markdown: string;
  diagram: DiagramSpec;
  mcqs: McqQuestion[];
  bank: Omit<BankItem, 'id'>[];
}

const TRACK_TEMPLATES: Record<Exclude<Track, 'General'>, TrackTemplate> = {
  'System Design': {
    title: 'System Design Roadmap',
    markdown: `# System Design Roadmap
## Stage 1: Foundations
- What system design is: turning requirements into a reliable architecture.
- Functional requirements list what the system must do.
- Non-functional requirements list how well it must do it: speed, scale, reliability, and cost.
- Start every design with a clear problem statement and a scope.
- Back-of-the-envelope math checks traffic, storage, and bandwidth early.
- Latency is the time one request takes. Throughput is how many requests finish per second.
## Stage 2: Core Building Blocks
- A client is any app or browser that sends requests.
- An API gateway receives requests, checks them, and routes them to services.
- A service holds one business capability and owns its data.
- A load balancer spreads traffic across healthy server instances.
- A cache stores hot data in fast memory to cut database reads.
- A message queue decouples producers from consumers for async work.
- A database stores durable state. Use SQL for strong relations and transactions.
- Object storage holds files and large blobs outside the database.
- A CDN caches static content close to users.
## Stage 3: Scaling
- Vertical scaling means a bigger machine. It is simple but has a hard ceiling.
- Horizontal scaling means more machines behind a load balancer.
- Stateless services are easy to scale because any instance can serve any request.
- Keep session state in a shared store, not in one server's memory.
- Sharding splits data across nodes by a partition key.
- Replication keeps copies of data to serve reads and survive failures.
- Read replicas reduce load on the primary database.
- Caching needs an expiry policy and an invalidation plan.
- Rate limiting protects services from overload and abuse.
## Stage 4: Data and Consistency
- ACID transactions keep data correct under concurrent writes.
- Eventual consistency means replicas converge over time, not at once.
- The CAP theorem says a partitioned system must trade off consistency and availability.
- Pick an idempotency key so retried writes do not create duplicates.
- Design indexes from real query patterns, not from guesses.
- Backups need restore tests, not just schedules.
## Stage 5: Reliability
- Single points of failure are components whose outage stops the whole system.
- Add redundancy and health checks to remove single points of failure.
- Timeouts stop one slow dependency from blocking every request.
- Retries need exponential backoff and jitter.
- Circuit breakers stop calls to a failing service for a short time.
- Graceful degradation keeps core features alive when extras fail.
- Monitoring uses logs, metrics, and traces together.
- Define SLIs, SLOs, and error budgets before launch.
## Stage 6: Common Designs
- A URL shortener needs a key generator, a lookup table, and a cache.
- A news feed needs fan-out on write or fan-out on read. Compare both.
- A chat service needs persistent connections and message ordering.
- A file upload service uses pre-signed URLs and object storage.
- A payment flow needs idempotency, audits, and strong consistency.
## Stage 7: Interview Method
- Step 1: clarify requirements and scale numbers.
- Step 2: sketch the high-level API and data model.
- Step 3: draw the box diagram with clients, gateway, services, and storage.
- Step 4: deep dive into one or two bottlenecks.
- Step 5: discuss trade-offs, failures, and monitoring.
## Practice Checklist
- Explain one design in five minutes with no notes.
- Draw the request path from client to database.
- Name one bottleneck and one fix for it.
- State one trade-off you made and why.
- Review your diagram after each mock interview.`,
    diagram: {
      type: 'layers',
      title: 'Typical Request Path',
      nodes: [
        { id: 'client', label: 'Client / Browser', group: 'Edge' },
        { id: 'cdn', label: 'CDN + Load Balancer', group: 'Edge' },
        { id: 'gateway', label: 'API Gateway', group: 'Service' },
        { id: 'service', label: 'Stateless Services', group: 'Service' },
        { id: 'cache', label: 'Cache (Redis)', group: 'Data' },
        { id: 'db', label: 'Primary DB + Replica', group: 'Data' },
      ],
      edges: [],
    },
    mcqs: [
      {
        id: 'sd-1',
        question: 'What does horizontal scaling add to a system?',
        options: ['More machines or instances to share the load', 'A faster CPU on one server', 'A larger database index', 'A second domain name'],
        correctIndex: 0,
        explanation: 'Horizontal scaling adds more instances behind a load balancer. Vertical scaling means a bigger single machine.',
      },
      {
        id: 'sd-2',
        question: 'Which component stores frequently read data in fast memory to reduce database load?',
        options: ['Message queue', 'Cache', 'Load balancer', 'Object storage'],
        correctIndex: 1,
        explanation: 'A cache keeps hot data in fast memory. It needs an expiry policy and an invalidation plan.',
      },
      {
        id: 'sd-3',
        question: 'Under a network partition, the CAP theorem says a distributed system must trade off which two properties?',
        options: ['Speed and storage', 'Consistency and availability', 'Security and cost', 'Latency and throughput'],
        correctIndex: 1,
        explanation: 'CAP: during a partition, choose consistency or availability. Partition tolerance is not optional in a distributed system.',
      },
      {
        id: 'sd-4',
        question: 'What is the main job of a load balancer?',
        options: ['Encrypt the database', 'Spread traffic across healthy server instances', 'Compile source code', 'Store user passwords'],
        correctIndex: 1,
        explanation: 'A load balancer routes incoming requests across healthy instances and removes failed ones from rotation.',
      },
      {
        id: 'sd-5',
        question: 'Which item is a non-functional requirement?',
        options: ['Users can upload a profile photo', 'The API answers within 200 ms at p95', 'Users can reset a password', 'Admins can export a report'],
        correctIndex: 1,
        explanation: 'Response time is a quality attribute. The other options describe features the system must do.',
      },
    ],
    bank: [
      {
        kind: 'interview',
        title: 'Design a URL shortener',
        prompt: 'Design a service that turns a long URL into a short link and redirects users quickly. Cover key generation, storage, caching, and scale.',
        difficulty: 'medium',
        hint: 'Start with read/write ratio. Redirects are read-heavy, so cache the mapping.',
        modelAnswer:
          'Requirements: create short links and redirect with low latency. Use a unique key generator (base62 counter or hash with collision check). Store key -> long URL in a database. Put a cache in front because reads dominate. Redirect with 301 or 302. Use a load balancer and stateless redirect services. Add rate limiting on creation. Estimate storage: 100M links x ~500 bytes is about 50 GB.',
      },
      {
        kind: 'interview',
        title: 'Scale a read-heavy API',
        prompt: 'A product API is read-heavy and the primary database is saturated. Walk through your scaling plan.',
        difficulty: 'medium',
        hint: 'Cache, read replicas, then sharding. Measure at each step.',
        modelAnswer:
          'First measure read/write ratio and hot keys. Add a cache for repeated reads with a clear expiry policy. Add read replicas for read traffic. Use pagination and avoid N+1 queries. Add indexes for real query patterns. If writes also grow, shard by a partition key. Add rate limiting and monitor p95 latency and cache hit rate.',
      },
      {
        kind: 'competitive',
        title: 'Capacity estimation drill',
        prompt: 'Estimate storage and bandwidth for 100 million shortened URLs that each get 10 redirects per day.',
        difficulty: 'medium',
        hint: 'Storage = count x bytes per record. Bandwidth = requests per second x response size.',
        modelAnswer:
          'Storage: 100M records x ~500 bytes = ~50 GB. Redirects: 100M x 10 = 1B per day, about 11,600 per second average, plan for 2-3x peak (~30k RPS). Response size ~1 KB gives ~30 MB/s at peak, mostly handled by cache and CDN.',
      },
      {
        kind: 'competitive',
        title: 'Rate limiter design',
        prompt: 'Design a rate limiter that allows 100 requests per minute per user across multiple API servers.',
        difficulty: 'hard',
        hint: 'A shared store is needed because servers are stateless. Compare token bucket and sliding window.',
        modelAnswer:
          'Use Redis with an atomic counter or token bucket keyed by user ID. Token bucket allows short bursts. Sliding window log gives exact counts but uses more memory. Return 429 with Retry-After when the limit is hit. Keep the check atomic with a Lua script or INCR plus EXPIRE.',
      },
    ],
  },
  DevOps: {
    title: 'DevOps Roadmap',
    markdown: `# DevOps Roadmap
## Stage 1: Culture and Foundations
- DevOps joins development and operations around one shared goal: fast, safe delivery.
- Version control is the single source of truth for code, config, and docs.
- Small, frequent commits reduce merge pain and risk.
- Trunk-based development keeps branches short and integration continuous.
- A pull request needs review, checks, and clear ownership.
## Stage 2: Build and Test
- Continuous integration builds and tests every change automatically.
- A pipeline is a repeatable sequence of stages: checkout, build, test, scan, package.
- Fast unit tests run on every commit.
- Integration tests check how parts work together.
- End-to-end tests cover critical user paths only.
- A build artifact should be immutable and versioned.
- Store artifacts in a registry, not on a laptop.
## Stage 3: Package and Release
- Containers package an app with its runtime dependencies.
- A Dockerfile should use a small base image and run as a non-root user.
- Images are tagged with a version or commit hash, never only latest.
- Semantic versioning communicates change type: major, minor, patch.
- A release should be repeatable and reversible.
## Stage 4: Deploy
- Infrastructure as Code describes servers and networks in versioned files.
- Terraform plans then applies changes. Review the plan before apply.
- Configuration belongs in environment variables or a secret manager.
- Never commit secrets to git.
- Blue-green deployment runs two environments and switches traffic after checks.
- Canary release sends a small share of traffic to a new version first.
- Rolling deployment replaces instances in small batches.
- Rollback must be tested like any other path.
## Stage 5: Operate and Observe
- The three pillars of observability are logs, metrics, and traces.
- A metric is a number over time, such as request rate or error rate.
- A trace follows one request across services.
- Logs should be structured JSON with a request ID.
- Alert on symptoms that hurt users, not on every spike.
- Dashboards answer one question quickly.
- Runbooks tell the on-call engineer what to do at 2 a.m.
- A postmortem is blameless and focuses on system fixes.
## Stage 6: Reliability and Security
- SLIs measure service health. SLOs set targets. Error budgets allow controlled risk.
- Health checks separate liveness from readiness.
- Least privilege limits what each service and user can access.
- Scan dependencies and images for known vulnerabilities.
- Encrypt traffic in transit and data at rest.
- Back up state and test restores.
## Stage 7: Core Tools to Know
- Git for version control.
- Docker for container images.
- Kubernetes for container orchestration.
- Terraform or OpenTofu for infrastructure as code.
- GitHub Actions or Jenkins for pipelines.
- Prometheus and Grafana for metrics and dashboards.
- One log stack, such as Loki or the ELK stack.
## Practice Checklist
- Write a pipeline that builds, tests, and publishes an image.
- Containerize a small API and run it locally.
- Write one Terraform file for a network and a server.
- Add a health endpoint and a metric to the API.
- Run a rollback drill and record the steps.`,
    diagram: {
      type: 'cycle',
      title: 'DevOps Delivery Loop',
      nodes: [
        { id: 'plan', label: 'Plan' },
        { id: 'code', label: 'Code' },
        { id: 'build', label: 'Build & Test' },
        { id: 'release', label: 'Release' },
        { id: 'deploy', label: 'Deploy' },
        { id: 'observe', label: 'Operate & Observe' },
      ],
      edges: [],
    },
    mcqs: [
      {
        id: 'do-1',
        question: 'What is the primary goal of continuous integration?',
        options: ['Integrate and test code changes automatically and often', 'Deploy every commit straight to production', 'Replace all manual testing', 'Store backups in git'],
        correctIndex: 0,
        explanation: 'CI merges and tests changes often so integration problems surface early. Deployment is a separate step.',
      },
      {
        id: 'do-2',
        question: 'What does Infrastructure as Code mean?',
        options: ['Writing servers and networks in versioned code files', 'Coding only on cloud computers', 'Automating code reviews', 'Compressing infrastructure logs'],
        correctIndex: 0,
        explanation: 'IaC describes infrastructure in versioned files. The same files can recreate environments safely.',
      },
      {
        id: 'do-3',
        question: 'Which statement describes a blue-green deployment?',
        options: ['Two environments exist, and traffic switches after the new one passes checks', 'Two developers deploy at the same time', 'Half the servers run without monitoring', 'Traffic is split 50/50 for a week'],
        correctIndex: 0,
        explanation: 'Blue-green runs the old and new versions side by side, then switches traffic. A canary sends only a small share first.',
      },
      {
        id: 'do-4',
        question: 'What are the three pillars of observability?',
        options: ['Logs, metrics, and traces', 'Branches, tags, and commits', 'Docker, Kubernetes, and Terraform', 'CPU, RAM, and disk'],
        correctIndex: 0,
        explanation: 'Logs record events, metrics are numbers over time, and traces follow a request across services.',
      },
      {
        id: 'do-5',
        question: 'Why does a service expose a readiness health check?',
        options: ['To confirm it can serve traffic before the load balancer sends requests', 'To show the build date', 'To replace monitoring', 'To speed up the container build'],
        correctIndex: 0,
        explanation: 'Readiness tells the load balancer the instance is ready. Liveness tells the orchestrator if the process is alive.',
      },
    ],
    bank: [
      {
        kind: 'interview',
        title: 'Explain CI/CD with a pipeline example',
        prompt: 'Describe a CI/CD pipeline for a small web API, from commit to production.',
        difficulty: 'easy',
        hint: 'List the stages in order. Add checks and a manual or automatic gate.',
        modelAnswer:
          'On pull request: checkout, install dependencies from a lockfile, lint, unit tests, build image, scan image. On merge to main: push image to registry with a version tag, deploy to staging, run smoke tests, then promote to production with a rolling or blue-green strategy. Keep a tested rollback path and notify the team on failure.',
      },
      {
        kind: 'interview',
        title: 'Roll back a bad deployment',
        prompt: 'A new release causes errors in production. What are your first steps?',
        difficulty: 'medium',
        hint: 'Stop the harm first. Diagnose second.',
        modelAnswer:
          'Confirm the error spike on dashboards. Roll back to the last good version or flip traffic back in blue-green. Verify health and error rate. Keep the failed artifact for analysis. Write a blameless postmortem with a concrete prevention item and add a check to the pipeline.',
      },
      {
        kind: 'competitive',
        title: 'Debug a 502 after deploy',
        prompt: 'The pipeline passed, but users get 502 Bad Gateway right after deploy. List your checks in order.',
        difficulty: 'medium',
        hint: 'Check the load balancer, then the app process, then readiness and ports.',
        modelAnswer:
          'Check load balancer target health. Check if the container is running and listening on the expected port. Check startup logs and readiness probe timing. Check environment variables and secrets. Verify the container listens on 0.0.0.0 inside the container, not only localhost.',
      },
      {
        kind: 'competitive',
        title: 'Write a safe Dockerfile',
        prompt: 'Write the key lines of a Dockerfile for a Node.js API that runs as a non-root user.',
        difficulty: 'easy',
        hint: 'Small base image, copy lockfile first, install, then copy code, then switch user.',
        modelAnswer:
          'FROM node:20-alpine\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci --omit=dev\nCOPY . .\nUSER node\nEXPOSE 3000\nCMD ["node", "server.js"]',
      },
    ],
  },
  'C++': {
    title: 'C++ Roadmap',
    markdown: `# C++ Roadmap
## Stage 1: Toolchain and Basics
- C++ is a compiled language with direct control over memory and performance.
- A compiler turns source files into object files, then a linker builds the executable.
- Learn one build system early: CMake is the common choice.
- main() is the entry point. It returns an int status to the operating system.
- Use iostream or the fmt library for output during learning.
- Types define size and meaning: int, double, bool, char, and std::string.
- Initialize variables. Uninitialized values hold garbage.
- const means a value cannot change after initialization.
## Stage 2: Value Semantics and References
- The stack stores automatic local variables with fast allocation.
- The heap stores dynamic allocations that live until freed.
- A reference is an alias to an existing object and cannot be rebound.
- A pointer stores an address and can be null or reassigned.
- Prefer references for required inputs and pointers for optional ones.
- Pass large objects by const reference to avoid copies.
- Return values by value. Modern compilers use copy elision and move semantics.
- Understand lvalues and rvalues before studying move constructors.
## Stage 3: Classes and RAII
- RAII ties a resource lifetime to an object lifetime. Acquire in the constructor, release in the destructor.
- A class has public, protected, and private sections.
- A constructor initializes members. Use member initializer lists.
- Mark single-argument constructors explicit to prevent hidden conversions.
- A virtual function allows derived classes to override behavior at runtime.
- A virtual destructor is required in polymorphic base classes.
- The rule of zero: prefer types that need no custom copy or move operations.
- The rule of five: if you write one of destructor, copy or move operations, write them all.
## Stage 4: Smart Pointers and Ownership
- std::unique_ptr owns one object exclusively and frees it automatically.
- std::shared_ptr shares ownership through reference counting.
- std::weak_ptr observes a shared object without extending its lifetime.
- Prefer unique_ptr. Use shared_ptr only when ownership is truly shared.
- Use std::make_unique and std::make_shared to create smart pointers.
- Never delete a pointer owned by a smart pointer.
## Stage 5: Standard Library
- std::vector stores contiguous elements with fast random access.
- std::array is a fixed-size array with value semantics.
- std::string manages text and frees memory automatically.
- std::map is ordered by key. std::unordered_map uses hashing for average O(1) lookup.
- std::set stores unique ordered values.
- std::deque supports fast push and pop at both ends.
- Algorithms like std::sort and std::find work on iterator ranges.
- Lambdas create inline callables with captured state.
- Use auto and range-based for loops to keep code clean.
- Keep functions small and const-correct.
## Stage 6: Templates and Generic Code
- A template writes code once for many types.
- Template parameters are checked when the template is instantiated.
- Concepts in C++20 state requirements on template parameters.
- Prefer standard algorithms over hand-written loops.
- constexpr moves work to compile time when possible.
- Namespaces group names and prevent collisions.
## Stage 7: Memory and Performance
- Prefer automatic storage and containers over raw new and delete.
- Avoid dangling pointers: never keep a pointer to a destroyed object.
- std::move casts to an rvalue reference. Use it only when the source is no longer needed.
- Reserve vector capacity when the final size is known.
- Measure before optimizing. Use a profiler, not guesses.
- Data layout and cache locality often matter more than small instruction counts.
- Use sanitizers such as AddressSanitizer during development.
## Practice Checklist
- Build a small project with CMake and warnings enabled.
- Implement a class that follows the rule of zero.
- Write a function template and constrain it with a concept.
- Fix one leak or use-after-free with a sanitizer.
- Solve five pointer and reference exercises from scratch.`,
    diagram: {
      type: 'flow',
      title: 'From Source to Executable',
      nodes: [
        { id: 'src', label: 'Source .cpp' },
        { id: 'pre', label: 'Preprocessor' },
        { id: 'comp', label: 'Compiler' },
        { id: 'link', label: 'Linker' },
        { id: 'bin', label: 'Executable' },
      ],
      edges: [
        { from: 'src', to: 'pre', label: 'headers' },
        { from: 'pre', to: 'comp', label: 'translation unit' },
        { from: 'comp', to: 'link', label: 'object files' },
        { from: 'link', to: 'bin', label: 'libraries' },
      ],
    },
    mcqs: [
      {
        id: 'cpp-1',
        question: 'Which keyword prevents a variable or member from being modified after initialization?',
        options: ['static', 'const', 'mutable', 'inline'],
        correctIndex: 1,
        explanation: 'const marks a value as read-only after initialization.',
      },
      {
        id: 'cpp-2',
        question: 'Which smart pointer owns an object exclusively?',
        options: ['std::shared_ptr', 'std::weak_ptr', 'std::unique_ptr', 'std::auto_ptr'],
        correctIndex: 2,
        explanation: 'std::unique_ptr has one owner. shared_ptr shares ownership; weak_ptr observes without owning.',
      },
      {
        id: 'cpp-3',
        question: 'RAII ties a resource lifetime to what?',
        options: ['The object or scope lifetime', 'The process exit code', 'The compiler version', 'The CPU cache'],
        correctIndex: 0,
        explanation: 'RAII acquires a resource in the constructor and releases it in the destructor, so scope controls lifetime.',
      },
      {
        id: 'cpp-4',
        question: 'What does a virtual function enable?',
        options: ['Runtime polymorphism through overriding', 'Faster compilation', 'Automatic memory management', 'Compile-time constants'],
        correctIndex: 0,
        explanation: 'A virtual function is dispatched at runtime through the object type, which enables overriding.',
      },
      {
        id: 'cpp-5',
        question: 'Which container gives contiguous storage and O(1) random access?',
        options: ['std::list', 'std::vector', 'std::set', 'std::map'],
        correctIndex: 1,
        explanation: 'std::vector stores elements contiguously, so indexing is O(1).',
      },
    ],
    bank: [
      {
        kind: 'interview',
        title: 'Explain RAII with an example',
        prompt: 'What is RAII, and why does it reduce bugs in C++?',
        difficulty: 'medium',
        hint: 'Connect resource lifetime to object lifetime. Mention destructors and exceptions.',
        modelAnswer:
          'RAII binds a resource to an object. The constructor acquires it and the destructor releases it. Example: std::unique_ptr<File> owns a file handle. When the object leaves scope, the destructor closes the file even if an exception is thrown, so leaks are much less likely.',
      },
      {
        kind: 'interview',
        title: 'unique_ptr vs shared_ptr',
        prompt: 'When should you use std::unique_ptr, and when is std::shared_ptr the right choice?',
        difficulty: 'medium',
        hint: 'Default to unique ownership. Shared ownership has a cost.',
        modelAnswer:
          'Use unique_ptr by default because ownership is exclusive and there is no reference-count overhead. Use shared_ptr only when several objects genuinely must extend the lifetime of one resource. Use weak_ptr for non-owning observers to break cycles.',
      },
      {
        kind: 'competitive',
        title: 'Reverse a linked list',
        prompt: 'Reverse a singly linked list in place and return the new head. Give the time and space complexity.',
        difficulty: 'medium',
        hint: 'Track prev, curr, and next pointers.',
        modelAnswer:
          'Node* prev = nullptr; Node* curr = head; while (curr) { Node* next = curr->next; curr->next = prev; prev = curr; curr = next; } return prev; Time O(n), extra space O(1).',
      },
      {
        kind: 'competitive',
        title: 'Two Sum with a hash map',
        prompt: 'Given an array of integers and a target, return indices of two numbers that add to the target.',
        difficulty: 'easy',
        hint: 'Store seen values in an unordered_map and look for target - x.',
        modelAnswer:
          'Use std::unordered_map<int, int> seen. For each index i, check if target - nums[i] exists; if so return those two indices. Otherwise store nums[i] -> i. Time O(n) average, space O(n).',
      },
    ],
  },
  Java: {
    title: 'Java Roadmap',
    markdown: `# Java Roadmap
## Stage 1: How Java Runs
- Java source files end in .java and compile to bytecode in .class files.
- javac compiles source code into platform-neutral bytecode.
- The JVM loads bytecode and runs it on any supported platform.
- The JIT compiler turns hot bytecode into native machine code at runtime.
- The JDK contains the compiler and tools. The JRE runs applications.
- A class is the unit of code. One public class per file matches the file name.
- main(String[] args) is the entry point for a standalone program.
- Java is strongly typed. Every variable has a declared type.
## Stage 2: Language Basics
- Primitive types: byte, short, int, long, float, double, boolean, char.
- Use BigDecimal for money and other exact decimal values.
- A variable should be initialized before use.
- An if statement chooses a branch. A switch works on ints, Strings, and enums.
- for, while, and do-while repeat work. Use for-each for collections.
- A method groups logic and declares a return type.
- Java passes arguments by value. For objects, the value is a reference copy.
- String is immutable. Use StringBuilder for many concatenations.
- equals() compares content. == compares references for objects.
- Always override hashCode when you override equals.
## Stage 3: Objects and OOP
- A class defines fields and methods. An object is an instance of a class.
- A constructor initializes a new object.
- Encapsulation keeps fields private and exposes behavior through methods.
- Inheritance extends a class with the extends keyword.
- A final class cannot be extended. A final method cannot be overridden.
- Method overriding gives a subclass its own version of a method.
- Polymorphism lets a parent type refer to a child object.
- An abstract class can mix shared state and abstract methods.
- An interface defines a contract. A class can implement many interfaces.
- Program to an interface, not to a concrete class.
- Prefer composition over deep inheritance trees.
## Stage 4: Collections and Generics
- Generics give type-safe reusable classes and methods.
- List is an ordered collection. ArrayList is the common array-backed implementation.
- LinkedList is useful mainly for heavy front insertion and removal.
- ArrayList uses contiguous storage. Vector is synchronized and rarely needed.
- HashMap stores key-value pairs with average O(1) lookup.
- LinkedHashMap keeps insertion order. TreeMap keeps keys sorted.
- HashSet stores unique values with average O(1) contains().
- Iterate with for-each. Remove items with Iterator.remove, not inside a for-each loop.
- Streams apply filter, map, and reduce in a readable pipeline.
- Collectors.toList() gathers stream results into a list.
## Stage 5: Exceptions
- An exception signals that normal flow cannot continue.
- Checked exceptions must be declared or handled at compile time.
- Unchecked exceptions extend RuntimeException.
- Catch the most specific exception first.
- Never swallow an exception with an empty catch block.
- Use try-with-resources for files, streams, and connections.
- Wrap low-level errors in domain exceptions when it adds context.
## Stage 6: Concurrency
- A thread runs code concurrently with other threads.
- Runnable and Callable describe work. Future holds a result.
- ExecutorService manages a thread pool. Shut it down when done.
- Shared mutable state needs synchronization or thread-safe types.
- volatile gives visibility, not atomicity.
- AtomicInteger and other atomics provide lock-free counters.
- ConcurrentHashMap is safe for concurrent access.
- Virtual threads in modern Java make many blocking tasks cheap.
- Prefer immutability to reduce shared-state bugs.
## Stage 7: JVM and Memory
- The heap stores objects. The stack stores method frames and local variables.
- Garbage collection frees objects that are no longer reachable.
- Memory leaks happen when references stay alive longer than needed.
- The classloader loads classes on demand.
- Learn common flags for heap size and GC logging.
- Use a profiler to find CPU and memory hot spots.
## Practice Checklist
- Build a console app with classes, an interface, and a collection.
- Write a stream pipeline that filters and groups records.
- Handle one checked exception with try-with-resources.
- Write a small ExecutorService example and shut it down correctly.
- Explain the difference between == and equals() out loud.`,
    diagram: {
      type: 'flow',
      title: 'Java Compile and Run Path',
      nodes: [
        { id: 'src', label: 'Hello.java' },
        { id: 'javac', label: 'javac Compiler' },
        { id: 'class', label: 'Hello.class Bytecode' },
        { id: 'jvm', label: 'JVM Classloader' },
        { id: 'run', label: 'JIT + Run' },
      ],
      edges: [
        { from: 'src', to: 'javac', label: 'compile' },
        { from: 'javac', to: 'class', label: 'bytecode' },
        { from: 'class', to: 'jvm', label: 'load' },
        { from: 'jvm', to: 'run', label: 'execute' },
      ],
    },
    mcqs: [
      {
        id: 'java-1',
        question: 'What is the main role of the JVM?',
        options: ['It edits Java source files', 'It loads and runs bytecode on any supported platform', 'It replaces the database', 'It compiles C++ code'],
        correctIndex: 1,
        explanation: 'The JVM runs bytecode. This lets the same .class file run on different platforms.',
      },
      {
        id: 'java-2',
        question: 'Which keyword prevents a class from being extended?',
        options: ['static', 'private', 'final', 'sealed'],
        correctIndex: 2,
        explanation: 'A final class cannot be extended. A final method cannot be overridden.',
      },
      {
        id: 'java-3',
        question: 'Which collection stores key-value pairs?',
        options: ['ArrayList', 'HashSet', 'HashMap', 'LinkedList'],
        correctIndex: 2,
        explanation: 'HashMap maps unique keys to values with average O(1) lookup.',
      },
      {
        id: 'java-4',
        question: 'What must happen to a checked exception?',
        options: ['It must be declared or handled at compile time', 'It is ignored automatically', 'It can only occur in threads', 'It must extend Error'],
        correctIndex: 0,
        explanation: 'The compiler requires checked exceptions to be caught or declared with throws.',
      },
      {
        id: 'java-5',
        question: 'What does garbage collection free?',
        options: ['Unused source files', 'Heap objects that are no longer reachable', 'Stack frames of running methods', 'Old bytecode on disk'],
        correctIndex: 1,
        explanation: 'The garbage collector reclaims heap objects that have no live references.',
      },
    ],
    bank: [
      {
        kind: 'interview',
        title: '== vs equals()',
        prompt: 'Explain the difference between == and equals() in Java.',
        difficulty: 'easy',
        hint: 'Primitives vs object references. Then content equality and hashCode.',
        modelAnswer:
          'For primitives, == compares values. For objects, == compares references. equals() compares content when a class overrides it, as String does. If you override equals(), always override hashCode() too so hash-based collections work correctly.',
      },
      {
        kind: 'interview',
        title: 'HashMap vs ConcurrentHashMap',
        prompt: 'Why is HashMap unsafe for concurrent writes, and how does ConcurrentHashMap help?',
        difficulty: 'medium',
        hint: 'Think about resizing and lock granularity.',
        modelAnswer:
          'HashMap is not synchronized. Concurrent writes can corrupt buckets or lose entries during resize. ConcurrentHashMap uses finer-grained locking and atomic updates, so concurrent reads and writes are safe with good throughput. It does not allow null keys or values.',
      },
      {
        kind: 'competitive',
        title: 'Two Sum using a HashMap',
        prompt: 'Given an int array and a target, return indices of two numbers that add up to the target.',
        difficulty: 'easy',
        hint: 'One pass. Store value -> index and look up target - nums[i].',
        modelAnswer:
          'Map<Integer, Integer> seen = new HashMap<>(); for (int i = 0; i < nums.length; i++) { int need = target - nums[i]; if (seen.containsKey(need)) return new int[]{seen.get(need), i}; seen.put(nums[i], i); } throw new IllegalArgumentException("No pair"); Time O(n), space O(n).',
      },
      {
        kind: 'competitive',
        title: 'First non-repeating character',
        prompt: 'Return the first character in a string that does not repeat. Return -1 if none exists.',
        difficulty: 'medium',
        hint: 'Count with a LinkedHashMap or an int array of 26, then scan again.',
        modelAnswer:
          'int[] count = new int[26]; for (char c : s.toCharArray()) count[c - 97]++; for (int i = 0; i < s.length(); i++) if (count[s.charAt(i) - 97] == 1) return i; return -1; Time O(n), space O(1).',
      },
    ],
  },
};

// ---------------------------------------------------------------------------
// Markdown / text to numbered blocks
// ---------------------------------------------------------------------------

function splitLongParagraph(text: string): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= 240) return clean ? [clean] : [];
  const sentences = clean.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [clean];
  const out: string[] = [];
  let current = '';
  for (const s of sentences) {
    const piece = s.trim();
    if (!piece) continue;
    if (current && (current + ' ' + piece).length > 220) {
      out.push(current);
      current = piece;
    } else {
      current = current ? `${current} ${piece}` : piece;
    }
  }
  if (current) out.push(current);
  return out;
}

export function parseTextToBlocks(raw: string): DocBlock[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const blocks: Omit<DocBlock, 'line'>[] = [];
  let inCode = false;
  let codeLang = '';
  let codeBuffer: string[] = [];

  const flushCode = () => {
    const text = codeBuffer.join('\n').trim();
    if (text) blocks.push({ kind: 'code', text, lang: codeLang || undefined });
    codeBuffer = [];
    codeLang = '';
  };

  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+$/, '');
    const trimmed = line.trim();

    if (trimmed.startsWith('```')) {
      if (inCode) {
        flushCode();
        inCode = false;
      } else {
        inCode = true;
        codeLang = trimmed.slice(3).trim();
      }
      continue;
    }
    if (inCode) {
      codeBuffer.push(rawLine);
      continue;
    }
    if (!trimmed) continue;

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      blocks.push({ kind: 'heading', text: headingMatch[2].trim(), level: headingMatch[1].length });
      continue;
    }
    const bulletMatch = trimmed.match(/^(?:[-*•]|\d+[.)])\s+(.+)$/);
    if (bulletMatch) {
      for (const piece of splitLongParagraph(bulletMatch[1])) {
        blocks.push({ kind: 'list', text: piece });
      }
      continue;
    }
    if (/^(note|tip|warning|important)\s*:/i.test(trimmed)) {
      blocks.push({ kind: 'note', text: trimmed });
      continue;
    }
    for (const piece of splitLongParagraph(trimmed)) {
      blocks.push({ kind: 'paragraph', text: piece });
    }
  }
  if (inCode) flushCode();

  return blocks.map((b, i) => ({ ...b, line: i + 1 }));
}

function reindex(blocks: Omit<DocBlock, 'line'>[] | DocBlock[]): DocBlock[] {
  return blocks
    .filter((b) => b.text && b.text.trim())
    .map((b, i) => ({ ...b, text: b.text.trim(), line: i + 1 }));
}

// ---------------------------------------------------------------------------
// Deterministic builders
// ---------------------------------------------------------------------------

function slugTrack(track: Track): string {
  return track.toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

function templateRoadmap(blocks: DocBlock[]): RoadmapStep[] {
  const headings = blocks.filter((b) => b.kind === 'heading' && (b.level || 1) >= 2);
  const steps: RoadmapStep[] = headings.slice(0, 8).map((h, i) => ({
    step: i + 1,
    title: h.text.replace(/^Stage\s+\d+:\s*/i, ''),
    detail: `Study lines near #${h.line} and finish the practice checklist.`,
  }));
  return steps.length > 0 ? steps : [{ step: 1, title: 'Overview', detail: 'Read the document and tag lines that need help.' }];
}

function deriveRoadmap(blocks: DocBlock[]): RoadmapStep[] {
  const headings = blocks.filter((b) => b.kind === 'heading');
  const picks = headings.slice(0, 7);
  if (picks.length === 0) {
    return [
      { step: 1, title: 'Survey the material', detail: 'Skim the raw source and note the main topic.' },
      { step: 2, title: 'Read closely', detail: 'Read each numbered block and tag unclear lines.' },
      { step: 3, title: 'Test yourself', detail: 'Answer the MCQs and review each explanation.' },
      { step: 4, title: 'Practice answers', detail: 'Write model answers for the interview bank.' },
    ];
  }
  return picks.map((h, i) => {
    const next = picks[i + 1]?.line ?? blocks[blocks.length - 1].line;
    const detailBlock = blocks.find((b) => b.line > h.line && b.line < next && b.kind !== 'heading');
    return {
      step: i + 1,
      title: h.text,
      detail: detailBlock ? detailBlock.text.slice(0, 120) : `Revise lines #${h.line} to #${Math.max(h.line, next - 1)}.`,
    };
  });
}

function cleanTitleFromText(raw: string, sourceName?: string): string {
  const firstHeading = raw.split('\n').find((l) => /^#{1,3}\s+/.test(l.trim()));
  if (firstHeading) return firstHeading.replace(/^#{1,3}\s+/, '').trim().slice(0, 100);
  if (sourceName) return sourceName.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').trim().slice(0, 100);
  const firstLine = raw.split('\n').map((l) => l.trim()).find(Boolean) || 'Study Session';
  return firstLine.slice(0, 80);
}

function fallbackDiagram(track: Track, blocks: DocBlock[]): DiagramSpec {
  if (track !== 'General') return TRACK_TEMPLATES[track].diagram;
  const headings = blocks.filter((b) => b.kind === 'heading').slice(0, 5);
  const nodes = headings.length >= 2
    ? headings.map((h, i) => ({ id: `n${i + 1}`, label: h.text.slice(0, 30) }))
    : [
        { id: 'n1', label: 'Source Material' },
        { id: 'n2', label: 'Key Concepts' },
        { id: 'n3', label: 'Practice' },
        { id: 'n4', label: 'Mastery' },
      ];
  const edges = nodes.slice(0, -1).map((n, i) => ({ from: n.id, to: nodes[i + 1].id }));
  return { type: 'flow', title: 'Study Flow', nodes, edges };
}

function shuffleWithSeed<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = seed || 1;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function clozeMcqs(blocks: DocBlock[], track: Track): McqQuestion[] {
  const source = blocks.filter((b) => (b.kind === 'paragraph' || b.kind === 'list' || b.kind === 'note') && b.text.split(/\s+/).length >= 7);
  const allWords = Array.from(
    new Set(
      blocks
        .flatMap((b) => b.text.match(/[A-Za-z][A-Za-z-]{4,}/g) || [])
        .map((w) => w.toLowerCase())
    )
  );
  const out: McqQuestion[] = [];
  const step = Math.max(1, Math.floor(source.length / 6));
  for (let i = 0; i < source.length && out.length < 6; i += step) {
    const block = source[i];
    const words = block.text.match(/[A-Za-z][A-Za-z-]{4,}/g) || [];
    if (words.length === 0) continue;
    const target = [...words].sort((a, b) => b.length - a.length)[0];
    const blanked = block.text.replace(new RegExp(`\\b${target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`), '____');
    const distractors = allWords
      .filter((w) => w !== target.toLowerCase() && w.length >= 4)
      .slice((i * 7) % Math.max(1, allWords.length - 4))
      .slice(0, 3);
    const fillers = ['process', 'system', 'method', 'result', 'data'];
    while (distractors.length < 3) {
      const f = fillers[distractors.length];
      if (f !== target.toLowerCase() && !distractors.includes(f)) distractors.push(f);
    }
    const options = shuffleWithSeed([target, ...distractors], block.line * 17 + 3);
    out.push({
      id: `cloze-${block.line}`,
      question: `Line #${block.line}: "${blanked}" — which word fills the blank?`,
      options: options as [string, string, string, string],
      correctIndex: options.findIndex((o) => o === target),
      explanation: `Line #${block.line} says: "${block.text}"`,
      lineRef: block.line,
    });
  }
  if (out.length >= 5) return out.slice(0, 6);
  // Not enough long paragraphs in the source: mix in curated track questions.
  if (track !== 'General') {
    const curated = TRACK_TEMPLATES[track].mcqs;
    return [...out, ...curated].slice(0, Math.max(5, out.length + 3));
  }
  const generic = genericMcqs();
  return [...out, ...generic].slice(0, Math.max(5, out.length + 3));
}

function genericMcqs(): McqQuestion[] {
  return [
    {
      id: 'gen-1',
      question: 'What is the best first step when you study new material?',
      options: ['Skim the structure and list key terms', 'Memorize every sentence', 'Skip the examples', 'Read only the last page'],
      correctIndex: 0,
      explanation: 'A quick survey builds a mental map before close reading.',
    },
    {
      id: 'gen-2',
      question: 'Which activity best checks whether you understand a concept?',
      options: ['Highlight the text again', 'Explain it in your own words without notes', 'Copy the text into a new file', 'Read the title twice'],
      correctIndex: 1,
      explanation: 'Recall and explanation show real understanding. Re-reading feels easy but is weaker.',
    },
    {
      id: 'gen-3',
      question: 'You miss an MCQ. What should you do next?',
      options: ['Review the explanation and the related line', 'Ignore it and move on', 'Delete the session', 'Change the topic'],
      correctIndex: 0,
      explanation: 'Review the correct answer and the source line, then test yourself again later.',
    },
    {
      id: 'gen-4',
      question: 'Why should you verify AI-generated study notes?',
      options: ['AI outputs can contain errors', 'AI notes are always too short', 'AI cannot read text', 'AI notes cost more'],
      correctIndex: 0,
      explanation: 'Generated content can contain mistakes. Always check critical facts against the source.',
    },
    {
      id: 'gen-5',
      question: 'What makes spaced review effective?',
      options: ['Reviewing at growing intervals over time', 'Reviewing once for many hours', 'Only reviewing before the exam', 'Never reviewing after the first read'],
      correctIndex: 0,
      explanation: 'Spacing reviews out strengthens long-term memory.',
    },
  ];
}

function fallbackBank(track: Track, blocks: DocBlock[]): BankItem[] {
  if (track !== 'General') {
    return TRACK_TEMPLATES[track].bank.map((item, i) => ({ ...item, id: `bank-${slugTrack(track)}-${i + 1}` }));
  }
  const headings = blocks.filter((b) => b.kind === 'heading').slice(0, 3);
  const items: BankItem[] = [];
  const topics = headings.length > 0 ? headings : [blocks[0]].filter(Boolean);
  topics.forEach((h, i) => {
    const related = blocks.find((b) => b.line > h.line && b.kind !== 'heading') || h;
    items.push({
      id: `bank-gen-${i + 1}`,
      kind: 'interview',
      title: `Explain: ${h.text.slice(0, 50)}`,
      prompt: `Explain "${h.text}" in your own words. Give one example and one common mistake.`,
      difficulty: 'medium',
      hint: `Start from line #${h.line} and use the key terms in your own words.`,
      modelAnswer: related.text,
      lineRef: h.line,
    });
  });
  items.push({
    id: 'bank-gen-c1',
    kind: 'competitive',
    title: 'Teach-back challenge',
    prompt: 'Write a short explanation of the main idea for a classmate, then list three facts you must verify.',
    difficulty: 'easy',
    hint: 'Use simple sentences. One idea per sentence.',
    modelAnswer: headings[0]
      ? `Main idea: ${headings[0].text}. Support it with the key lines in this document, and verify each critical fact in the raw source.`
      : 'State the main idea, support it with key lines from the document, and verify critical facts in the raw source.',
  });
  items.push({
    id: 'bank-gen-c2',
    kind: 'competitive',
    title: 'Timed recall drill',
    prompt: 'Close the document. List five key points from memory in two minutes. Then reopen and mark the gaps.',
    difficulty: 'medium',
    hint: 'Focus on gaps, not on what you already know.',
    modelAnswer: 'Compare your list with the numbered document. Tag the lines you missed and ask the Doubt Solver about them.',
  });
  return items;
}

function buildFromPrompt(track: Track, prompt: string): {
  title: string;
  rawSource: string;
  blocks: DocBlock[];
  roadmap: RoadmapStep[];
  diagrams: DiagramSpec[];
  mcqs: McqQuestion[];
  bank: BankItem[];
} {
  const resolved: Exclude<Track, 'General'> = track === 'General' ? 'System Design' : track;
  const template = TRACK_TEMPLATES[resolved];
  const rawSource = template.markdown;
  const blocks = parseTextToBlocks(rawSource);
  return {
    title: template.title,
    rawSource,
    blocks,
    roadmap: templateRoadmap(blocks),
    diagrams: [template.diagram],
    mcqs: template.mcqs.map((m) => ({ ...m })),
    bank: template.bank.map((item, i) => ({ ...item, id: `bank-${slugTrack(resolved)}-${i + 1}` })),
  };
}

function buildFromText(text: string, sourceName: string | undefined, track: Track): {
  title: string;
  rawSource: string;
  blocks: DocBlock[];
  roadmap: RoadmapStep[];
  diagrams: DiagramSpec[];
  mcqs: McqQuestion[];
  bank: BankItem[];
} {
  const rawSource = text.trim();
  let blocks = parseTextToBlocks(rawSource);
  if (blocks.length === 0) {
    blocks = [{ line: 1, kind: 'paragraph', text: rawSource.slice(0, 500) }];
  }
  const resolvedTrack = track === 'General' ? detectTrack(rawSource) : track;
  return {
    title: cleanTitleFromText(rawSource, sourceName),
    rawSource,
    blocks,
    roadmap: deriveRoadmap(blocks),
    diagrams: [fallbackDiagram(resolvedTrack, blocks)],
    mcqs: clozeMcqs(blocks, resolvedTrack),
    bank: fallbackBank(resolvedTrack, blocks),
  };
}

// ---------------------------------------------------------------------------
// Gemini helpers (optional; any failure falls back to deterministic output)
// ---------------------------------------------------------------------------

const LlmBlockSchema = z.object({
  kind: z.enum(['heading', 'paragraph', 'code', 'list', 'note']),
  text: z.string().min(1),
  level: z.number().int().min(1).max(3).optional(),
  lang: z.string().optional(),
});

const LlmDiagramSchema = z.object({
  type: z.enum(['flow', 'layers', 'cycle']),
  title: z.string().min(1),
  nodes: z.array(z.object({ id: z.string().min(1), label: z.string().min(1), group: z.string().optional() })).min(2),
  edges: z.array(z.object({ from: z.string().min(1), to: z.string().min(1), label: z.string().optional() })).default([]),
});

const LlmGeneratedSchema = z.object({
  title: z.string().min(1).max(140),
  roadmap: z.array(z.object({ title: z.string().min(1), detail: z.string().default('') })).min(1),
  blocks: z.array(LlmBlockSchema).min(5),
  diagrams: z.array(LlmDiagramSchema).default([]),
  mcqs: z
    .array(
      z.object({
        question: z.string().min(3),
        options: z.array(z.string().min(1)).length(4),
        correctIndex: z.number().int().min(0).max(3),
        explanation: z.string().default(''),
        lineRef: z.number().int().min(1).optional(),
      })
    )
    .min(5),
  bank: z
    .array(
      z.object({
        kind: z.enum(['interview', 'competitive']),
        title: z.string().min(1),
        prompt: z.string().min(3),
        difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
        hint: z.string().default(''),
        modelAnswer: z.string().min(1),
      })
    )
    .min(3),
});

type LlmGenerated = z.infer<typeof LlmGeneratedSchema>;

const GENERATED_JSON_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    roadmap: {
      type: 'array',
      items: {
        type: 'object',
        properties: { title: { type: 'string' }, detail: { type: 'string' } },
        required: ['title', 'detail'],
      },
    },
    blocks: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          kind: { type: 'string', enum: ['heading', 'paragraph', 'code', 'list', 'note'] },
          text: { type: 'string' },
          level: { type: 'integer' },
          lang: { type: 'string' },
        },
        required: ['kind', 'text'],
      },
    },
    diagrams: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['flow', 'layers', 'cycle'] },
          title: { type: 'string' },
          nodes: {
            type: 'array',
            items: {
              type: 'object',
              properties: { id: { type: 'string' }, label: { type: 'string' }, group: { type: 'string' } },
              required: ['id', 'label'],
            },
          },
          edges: {
            type: 'array',
            items: {
              type: 'object',
              properties: { from: { type: 'string' }, to: { type: 'string' }, label: { type: 'string' } },
              required: ['from', 'to'],
            },
          },
        },
        required: ['type', 'title', 'nodes'],
      },
    },
    mcqs: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          question: { type: 'string' },
          options: { type: 'array', items: { type: 'string' } },
          correctIndex: { type: 'integer' },
          explanation: { type: 'string' },
          lineRef: { type: 'integer' },
        },
        required: ['question', 'options', 'correctIndex', 'explanation'],
      },
    },
    bank: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          kind: { type: 'string', enum: ['interview', 'competitive'] },
          title: { type: 'string' },
          prompt: { type: 'string' },
          difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
          hint: { type: 'string' },
          modelAnswer: { type: 'string' },
        },
        required: ['kind', 'title', 'prompt', 'difficulty', 'hint', 'modelAnswer'],
      },
    },
  },
  required: ['title', 'roadmap', 'blocks', 'diagrams', 'mcqs', 'bank'],
};

function getGeminiClient(): GoogleGenAI | null {
  if (!isGeminiConfigured()) return null;
  try {
    return new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY as string,
      httpOptions: { headers: { 'User-Agent': 'learning-curve' } },
    });
  } catch {
    return null;
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Gemini request timed out.')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function safeJsonParse(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) return JSON.parse(candidate.slice(start, end + 1));
    throw new Error('Malformed JSON from model.');
  }
}

async function geminiGenerate(systemInstruction: string, prompt: string): Promise<LlmGenerated | null> {
  const ai = getGeminiClient();
  if (!ai) return null;
  try {
    const interaction = await withTimeout(
      ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: systemInstruction,
        input: prompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: GENERATED_JSON_SCHEMA,
        },
        generation_config: { thinking_level: 'low' },
      }),
      45000
    );
    const text = interaction.output_text;
    if (!text) return null;
    const parsed = LlmGeneratedSchema.safeParse(safeJsonParse(text));
    if (!parsed.success) return null;
    return parsed.data;
  } catch (err) {
    console.warn('[Learning Curve] Gemini fallback used:', (err as Error)?.message || 'unknown error');
    return null;
  }
}

async function geminiAnswerDoubt(
  track: Track,
  question: string,
  contextText: string
): Promise<string | null> {
  const ai = getGeminiClient();
  if (!ai) return null;
  try {
    const interaction = await withTimeout(
      ai.interactions.create({
        model: MODEL_NAME,
        system_instruction:
          'You are a patient study tutor. Answer the student question using the tagged lines and nearby context. Use simple, short sentences. Quote line numbers when you refer to them. If the context is not enough, say what is missing. Do not invent facts.',
        input: `Track: ${track}\n\nTAGGED LINES AND CONTEXT:\n${contextText}\n\nSTUDENT QUESTION:\n${question}`,
        store: false,
        response_format: { type: 'text' },
        generation_config: { thinking_level: 'low' },
      }),
      30000
    );
    const text = (interaction.output_text || '').trim();
    return text || null;
  } catch (err) {
    console.warn('[Learning Curve] Doubt fallback used:', (err as Error)?.message || 'unknown error');
    return null;
  }
}

function splitBlocksIntoLines(blocks: Omit<DocBlock, 'line'>[] | DocBlock[]): Omit<DocBlock, 'line'>[] {
  const out: Omit<DocBlock, 'line'>[] = [];
  for (const b of blocks) {
    if ((b.kind === 'paragraph' || b.kind === 'list' || b.kind === 'note') && b.text.length > 110) {
      const sentences = b.text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [b.text];
      const pieces = sentences.map((s) => s.trim()).filter(Boolean);
      if (pieces.length > 1) {
        for (const piece of pieces) out.push({ ...b, text: piece });
        continue;
      }
    }
    out.push({ ...b });
  }
  return out;
}

/**
 * Keep every AI block, split long blocks into sentence lines, and top up from the
 * deterministic track notes when the model returns too few numbered lines.
 */
function ensureMinLines(
  blocks: Array<Omit<DocBlock, 'line'> | DocBlock>,
  minLines: number,
  fallbackBlocks: DocBlock[]
): DocBlock[] {
  let next = reindex(splitBlocksIntoLines(blocks));
  if (next.length >= minLines) return next;

  const seen = new Set(next.map((b) => b.text.toLowerCase().slice(0, 70)));
  const extra: Omit<DocBlock, 'line'>[] = next.map((b) => ({ ...b }));
  const filler = fallbackBlocks.filter((b) => !seen.has(b.text.toLowerCase().slice(0, 70)));
  let addedHeading = false;
  for (const item of filler) {
    if (extra.length >= minLines) break;
    if (!addedHeading) {
      extra.push({ kind: 'heading', text: 'Extra Study Notes', level: 2 });
      addedHeading = true;
    }
    extra.push({ kind: item.kind, text: item.text, level: item.level, lang: item.lang });
  }
  next = reindex(extra);
  return next;
}

function fromLlm(
  llm: LlmGenerated,
  fallback: ReturnType<typeof buildFromPrompt>,
  track: Track,
  minLines: number
): ReturnType<typeof buildFromPrompt> {
  const blocks = ensureMinLines(llm.blocks, minLines, fallback.blocks);
  const mcqs: McqQuestion[] = llm.mcqs.map((m, i) => ({
    id: `llm-mcq-${i + 1}`,
    question: m.question,
    options: [m.options[0], m.options[1], m.options[2], m.options[3]] as [string, string, string, string],
    correctIndex: m.correctIndex,
    explanation: m.explanation || 'Review the related lines in the document.',
    lineRef: m.lineRef && m.lineRef <= blocks.length ? m.lineRef : undefined,
  }));
  const bank: BankItem[] = llm.bank.map((b, i) => ({
    id: `llm-bank-${i + 1}`,
    kind: b.kind,
    title: b.title,
    prompt: b.prompt,
    difficulty: b.difficulty,
    hint: b.hint || 'Break the problem into smaller steps.',
    modelAnswer: b.modelAnswer,
  }));
  const diagrams: DiagramSpec[] = llm.diagrams.length > 0 ? llm.diagrams : fallback.diagrams;
  const roadmap: RoadmapStep[] =
    llm.roadmap.length > 0
      ? llm.roadmap.map((r, i) => ({ step: i + 1, title: r.title, detail: r.detail }))
      : fallback.roadmap;
  return {
    title: llm.title.trim().slice(0, 140) || fallback.title,
    rawSource: fallback.rawSource,
    blocks,
    roadmap,
    diagrams,
    mcqs: mcqs.length >= 5 ? mcqs : [...mcqs, ...fallback.mcqs].slice(0, 5),
    bank: bank.length >= 3 ? bank : [...bank, ...fallback.bank].slice(0, 3),
  };
}

// ---------------------------------------------------------------------------
// Public generators used by routes
// ---------------------------------------------------------------------------

export interface GeneratedDocument {
  title: string;
  rawSource: string;
  blocks: DocBlock[];
  roadmap: RoadmapStep[];
  diagrams: DiagramSpec[];
  mcqs: McqQuestion[];
  bank: BankItem[];
}

export async function generateFromPrompt(prompt: string, trackInput: Track): Promise<GeneratedDocument> {
  const track = trackInput === 'General' ? detectTrack(prompt) : trackInput;
  const resolvedTrack: Track = track === 'General' ? 'System Design' : track;
  const fallback = buildFromPrompt(resolvedTrack, prompt);
  const llm = await geminiGenerate(
    'You are an expert curriculum designer for engineering students. Build a complete, accurate study document. Use simple, short sentences. Include a roadmap, numbered study notes, at least one deterministic diagram, at least 5 MCQs with 4 options and explanations, and at least 3 interview or competitive programming questions with hints and model answers. Ground the content in the requested track.',
    `Create a structured study document for this request. Track: ${resolvedTrack}. Request: "${prompt}". Return a heading block first, then clear sections. Use kind "code" for code samples. Keep each block short (under 220 characters when possible). Diagram type must be only "flow", "layers", or "cycle". CorrectIndex must match the correct option index (0-3).`
  );
  if (!llm) return fallback;
  return { ...fromLlm(llm, fallback, resolvedTrack, 45), rawSource: fallback.rawSource };
}

export async function generateFromText(
  text: string,
  sourceName: string | undefined,
  trackInput: Track,
  mode: 'ingest' | 'revise' = 'ingest'
): Promise<GeneratedDocument> {
  const detected = trackInput === 'General' ? detectTrack(text) : trackInput;
  const fallback = buildFromText(text, sourceName, detected);
  const excerpt = text.slice(0, 26000);
  const llm = await geminiGenerate(
    'You are an expert study editor. Turn raw study material into a clean numbered study document. Stay strictly grounded in the supplied material. Do not add facts that are not supported by it. Use simple, short sentences. Produce a roadmap, structured blocks, one diagram, at least 5 MCQs with answers, and at least 3 interview or competitive questions.',
    `${mode === 'revise' ? 'Rewrite and improve' : 'Structure'} the following study material into a clear study document. Detected track: ${detected}. Source name: ${sourceName || 'pasted text'}. Keep all important facts. Prefer heading, paragraph, list, and code blocks. Source material:\n\n${excerpt}`
  );
  if (!llm) return fallback;
  const minLines = Math.min(fallback.blocks.length, 60);
  const merged = fromLlm(llm, fallback, detected, minLines);
  return { ...merged, rawSource: fallback.rawSource };
}

export async function reviseDocument(
  session: WorkspaceSession,
  opts: { instruction?: string; text?: string; sourceName?: string; track?: Track }
): Promise<GeneratedDocument> {
  const track = opts.track || session.track;
  if (opts.text && opts.text.trim().length >= 30) {
    const regen = await generateFromText(opts.text, opts.sourceName || session.sourceName, track, 'revise');
    if (opts.instruction && opts.instruction.trim()) {
      return {
        ...regen,
        blocks: reindex([{ kind: 'note', text: `Revision note: ${opts.instruction.trim().slice(0, 300)}` }, ...regen.blocks]),
      };
    }
    return regen;
  }

  const instruction = (opts.instruction || '').trim();
  const currentText = session.rawSource || session.blocks.map((b) => b.text).join('\n');

  // Try a model rewrite grounded in the current document.
  const llm = await geminiGenerate(
    'You are an expert study editor. Apply the requested revision to the study document in place. Keep the same track and keep facts accurate. Return the full updated document with roadmap, blocks, diagram, 5+ MCQs, and 3+ interview or competitive questions.',
    `Track: ${track}. Revision request: "${instruction}". Current document:\n\n${currentText.slice(0, 24000)}`
  );
  if (llm) {
    const fallback = buildFromText(currentText, session.sourceName, track);
    const minLines = Math.min(fallback.blocks.length, 60);
    const merged = fromLlm(llm, fallback, track, minLines);
    return { ...merged, rawSource: session.rawSource };
  }

  // Deterministic fallback: template refresh for prompt sessions, or note + reindex.
  if (session.sourceType === 'prompt') {
    const resolved: Exclude<Track, 'General'> = track === 'General' ? 'System Design' : track;
    const base = buildFromPrompt(resolved, session.prompt || instruction);
    const noteText = instruction ? `Revision note: ${instruction.slice(0, 300)}` : 'Revision refreshed.';
    return {
      ...base,
      blocks: reindex([{ kind: 'note', text: noteText }, ...base.blocks]),
      rawSource: session.rawSource || base.rawSource,
    };
  }

  const concise = /short|concise|brief|summar|simplif/i.test(instruction);
  let nextBlocks: Omit<DocBlock, 'line'>[];
  if (concise) {
    const seenHeadings = new Set<string>();
    const trimmed: Omit<DocBlock, 'line'>[] = [];
    let keptInSection = 0;
    for (const b of session.blocks) {
      if (b.kind === 'heading') {
        trimmed.push(b);
        const key = b.text.toLowerCase();
        if (!seenHeadings.has(key)) seenHeadings.add(key);
        keptInSection = 0;
      } else if (keptInSection < 2) {
        trimmed.push(b);
        keptInSection += 1;
      }
    }
    nextBlocks = [{ kind: 'note', text: `Revision applied: ${instruction.slice(0, 300)}` }, ...trimmed];
  } else {
    nextBlocks = [{ kind: 'note', text: `Revision applied: ${instruction.slice(0, 300)}` }, ...session.blocks];
  }
  const blocks = reindex(nextBlocks);
  return {
    title: session.title,
    rawSource: session.rawSource,
    blocks,
    roadmap: deriveRoadmap(blocks),
    diagrams: session.diagrams.length > 0 ? session.diagrams : [fallbackDiagram(track, blocks)],
    mcqs: session.mcqs.length >= 5 ? session.mcqs : clozeMcqs(blocks, track),
    bank: session.bank.length >= 3 ? session.bank : fallbackBank(track, blocks),
  };
}

function keyTerms(text: string): string[] {
  const words = text.match(/[A-Za-z][A-Za-z+#-]{3,}/g) || [];
  const stop = new Set(['this', 'that', 'with', 'from', 'have', 'will', 'must', 'into', 'when', 'then', 'they', 'them', 'their', 'each', 'only', 'also', 'more', 'than', 'your', 'used', 'uses', 'using', 'line', 'lines']);
  const unique: string[] = [];
  for (const w of words) {
    const lower = w.toLowerCase();
    if (stop.has(lower) || unique.some((u) => u.toLowerCase() === lower)) continue;
    unique.push(w);
    if (unique.length >= 4) break;
  }
  return unique;
}

export async function answerDoubt(
  session: WorkspaceSession,
  lineNumbers: number[],
  question: string
): Promise<string> {
  const validLines = Array.from(new Set(lineNumbers.filter((n) => n >= 1))).sort((a, b) => a - b);
  const selected = validLines
    .map((n) => session.blocks.find((b) => b.line === n))
    .filter((b): b is DocBlock => Boolean(b));
  const neighborLines = new Set<number>();
  for (const n of validLines) {
    if (n - 1 >= 1) neighborLines.add(n - 1);
    if (n + 1 <= session.blocks.length) neighborLines.add(n + 1);
  }
  validLines.forEach((n) => neighborLines.delete(n));
  const neighbors = Array.from(neighborLines)
    .sort((a, b) => a - b)
    .map((n) => session.blocks.find((b) => b.line === n))
    .filter((b): b is DocBlock => Boolean(b));

  const contextLines = [...selected, ...neighbors].slice(0, 8);
  const contextText = contextLines.map((b) => `[Line #${b.line}] ${b.text}`).join('\n');

  const llmAnswer = await geminiAnswerDoubt(session.track, question, contextText);
  if (llmAnswer) return llmAnswer;

  if (selected.length === 0) {
    return `No line is tagged yet. Click a numbered line such as #40 in the document. Then ask again, and I will explain that line with its neighbors.`;
  }

  const parts: string[] = [];
  parts.push(`You asked: "${question.slice(0, 300)}"`);
  parts.push('');
  parts.push(`Tagged context: ${selected.map((b) => `#${b.line}`).join(', ')}.`);
  for (const b of selected.slice(0, 4)) {
    parts.push(`- Line #${b.line}: "${b.text}"`);
  }
  const terms = keyTerms(selected.map((b) => b.text).join(' '));
  parts.push('');
  if (terms.length > 0) {
    parts.push(`Key terms to focus on: ${terms.join(', ')}.`);
  }
  if (neighbors.length > 0) {
    const block = neighbors[0];
    parts.push(`Nearby context at line #${block.line}: "${block.text}"`);
  }
  parts.push('');
  const trackTip: Record<string, string> = {
    'System Design': 'For system design, ask three questions: what is the bottleneck, what is the failure mode, and what trade-off did the design make?',
    DevOps: 'For DevOps, connect the line to the pipeline stage: build, test, release, deploy, or observe.',
    'C++': 'For C++, check object lifetime, ownership, and cost of copies. Then write a tiny program to confirm.',
    Java: 'For Java, check the type contract, the collection behavior, and what happens at runtime.',
    General: 'To check your understanding, rewrite the tagged line in one sentence of your own words.',
  };
  parts.push(trackTip[session.track] || trackTip.General);
  parts.push('This is a local fallback answer. Add a Gemini key on the server for a fuller explanation. Always verify critical details in the raw source.');
  return parts.join('\n');
}

export function gradeQuiz(
  session: WorkspaceSession,
  answers: Record<string, number>
): { attempt: WorkspaceSession['attempts'][number] } {
  let score = 0;
  for (const q of session.mcqs) {
    if (answers[q.id] === q.correctIndex) score += 1;
  }
  const total = session.mcqs.length || 0;
  const percentage = total > 0 ? Math.round((score / total) * 1000) / 10 : 0;
  return {
    attempt: {
      id: `attempt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      answers,
      score,
      total,
      percentage,
      createdAt: new Date().toISOString(),
    },
  };
}

export function isValidTrack(value: unknown): value is Track {
  return typeof value === 'string' && (TRACK_VALUES as string[]).includes(value);
}
