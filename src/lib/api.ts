const API_BASE_URL = "http://localhost:8000";

export interface PolicySpace {
  id: string;
  name: string;
  description: string;
  created_by: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreatePolicySpaceRequest {
  id: string;
  name: string;
  description: string;
  created_by: string;
}

export async function getPolicySpaces(
  isActive?: boolean
): Promise<PolicySpace[]> {
  const url = new URL(`${API_BASE_URL}/api/v1/policy-spaces/`);
  if (isActive !== undefined) {
    url.searchParams.append("is_active", String(isActive));
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("Failed to fetch policy spaces");
  }
  return response.json();
}

export async function createPolicySpace(
  data: CreatePolicySpaceRequest
): Promise<PolicySpace> {
  const response = await fetch(`${API_BASE_URL}/api/v1/policy-spaces/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    throw new Error("Failed to create policy space");
  }
  return response.json();
}

export async function getPolicySpace(id: string): Promise<PolicySpace> {
  const response = await fetch(`${API_BASE_URL}/api/v1/policy-spaces/${id}`);
  if (!response.ok) {
    throw new Error("Failed to fetch policy space");
  }
  return response.json();
}

export interface Document {
  id: string;
  name: string;
  file_path: string;
  policy_space_id: string;
  created_by: string;
  description?: string;
  created_at: string;
  updated_at: string;
}

export interface UploadDocumentRequest {
  file: File;
  created_by: string;
  description?: string;
}

export async function getDocuments(policySpaceId: string): Promise<Document[]> {
  const response = await fetch(
    `${API_BASE_URL}/api/v1/documents/${policySpaceId}`
  );
  if (!response.ok) {
    throw new Error("Failed to fetch documents");
  }
  return response.json();
}

export async function uploadDocument(
  policySpaceId: string,
  data: UploadDocumentRequest
): Promise<Document> {
  const formData = new FormData();
  formData.append("file", data.file);
  formData.append("created_by", data.created_by);
  if (data.description) {
    formData.append("description", data.description);
  }

  const response = await fetch(
    `${API_BASE_URL}/api/v1/documents/upload/${policySpaceId}`,
    {
      method: "POST",
      body: formData,
    }
  );

  if (!response.ok) {
    throw new Error("Failed to upload document");
  }
  return response.json();
}

export interface GenerateRulesRequest {
  document_id: string;
  generated_by: string;
  rule_type: "compliance" | "security" | "operational" | "legal";
  severity: "low" | "medium" | "high" | "critical";
}

export interface Rule {
  id: string;
  policy_space_id: string;
  document_id: string;
  rule_name: string;
  rule_description: string;
  rule_content: Record<string, unknown>;
  rule_type: string;
  severity: string;
  generated_by: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface GenerateRulesResponse {
  id: string;
  policy_space_id: string;
  document_id: string;
  rule_name: string;
  rule_description: string;
  rule_content: Record<string, unknown>;
  rule_type: string;
  severity: string;
  generated_by: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export async function generateRules(
  request: GenerateRulesRequest,
  onProgress?: (chunk: string) => void
): Promise<GenerateRulesResponse> {
  const response = await fetch(`${API_BASE_URL}/api/v1/rules/generate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    throw new Error("Failed to generate rules");
  }

  // Handle streaming response
  if (response.body && onProgress) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let finalRulesResponse: GenerateRulesResponse | null = null;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (line.trim()) {
            try {
              const parsed = JSON.parse(line.trim()) as Record<string, unknown>;

              // Handle different types of streaming messages
              if (parsed.status === "streaming") {
                // Progress update with enhanced info
                const charInfo = parsed.total_chars
                  ? ` (${parsed.total_chars} chars)`
                  : "";
                onProgress(
                  `🔄 Processing AI chunk ${parsed.chunk}${charInfo}: ${parsed.partial_content}`
                );
              } else if (parsed.status === "parsing") {
                // Rules parsing phase
                onProgress(`🔍 ${parsed.message}`);
              } else if (parsed.status === "completed") {
                // Generation completed
                onProgress(
                  `✅ Generation completed! Saved ${parsed.saved_rules} rules to database.`
                );
              } else if (parsed.status === "error") {
                // Error occurred
                onProgress(`❌ Error: ${parsed.message}`);
                throw new Error(String(parsed.message));
              } else if (parsed.rules && Array.isArray(parsed.rules)) {
                // Final rules response
                finalRulesResponse = parsed as unknown as GenerateRulesResponse;
                onProgress(
                  `📋 Successfully generated ${parsed.rules.length} compliance rules!`
                );

                // Show each rule as it's processed
                parsed.rules.forEach(
                  (rule: Record<string, unknown>, index: number) => {
                    onProgress(
                      `   ${index + 1}. ${rule.name} (${rule.severity}) - ${
                        rule.category
                      }`
                    );
                  }
                );
              }
            } catch {
              // If not JSON, treat as raw progress message
              onProgress(line.trim());
            }
          }
        }
      }

      // Process any remaining buffer
      if (buffer.trim()) {
        try {
          const parsed = JSON.parse(buffer.trim()) as Record<string, unknown>;
          if (parsed.rules && Array.isArray(parsed.rules)) {
            finalRulesResponse = parsed as unknown as GenerateRulesResponse;
          }
        } catch {
          onProgress(buffer.trim());
        }
      }

      // Return the final result or a default response structure
      return (
        finalRulesResponse || {
          id: "",
          policy_space_id: request.document_id,
          document_id: request.document_id,
          rule_name: "Generated Rule",
          rule_description: "Rule generated successfully",
          rule_content: {},
          rule_type: request.rule_type,
          severity: request.severity,
          generated_by: request.generated_by,
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }
      );
    } finally {
      reader.releaseLock();
    }
  }

  // For non-streaming, just return the JSON
  return response.json();
}

export async function getRules(
  policySpaceId?: string,
  documentId?: number,
  isActive?: boolean
): Promise<Rule[]> {
  const url = new URL(`${API_BASE_URL}/api/v1/rules/`);

  if (policySpaceId) {
    url.searchParams.append("policy_space_id", policySpaceId);
  }
  if (documentId !== undefined) {
    url.searchParams.append("document_id", documentId.toString());
  }
  if (isActive !== undefined) {
    url.searchParams.append("is_active", String(isActive));
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("Failed to fetch rules");
  }
  return response.json();
}

export async function getRule(ruleId: string): Promise<Rule> {
  const response = await fetch(`${API_BASE_URL}/api/v1/rules/${ruleId}`);
  if (!response.ok) {
    throw new Error("Failed to fetch rule");
  }
  return response.json();
}

export async function deleteRule(ruleId: string): Promise<string> {
  const response = await fetch(`${API_BASE_URL}/api/v1/rules/${ruleId}`, {
    method: "DELETE",
  });
  if (!response.ok) {
    throw new Error("Failed to delete rule");
  }
  return response.text();
}

export async function toggleRuleStatus(ruleId: string): Promise<string> {
  const response = await fetch(
    `${API_BASE_URL}/api/v1/rules/${ruleId}/toggle`,
    {
      method: "PUT",
    }
  );
  if (!response.ok) {
    throw new Error("Failed to toggle rule status");
  }
  return response.text();
}

export async function deleteRulesByPolicySpace(
  policySpaceId: string
): Promise<string> {
  const response = await fetch(
    `${API_BASE_URL}/api/v1/rules/policy-space/${policySpaceId}`,
    {
      method: "DELETE",
    }
  );
  if (!response.ok) {
    throw new Error("Failed to delete rules by policy space");
  }
  return response.text();
}
