"use client";
import { useParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import {
  FileText,
  Bot,
  Upload,
  ArrowLeft,
  Loader2,
  ChevronDown,
  ChevronRight,
  Eye,
  AlertTriangle,
  Shield,
  BookOpen,
  Target,
  Flag,
} from "lucide-react";
import Link from "next/link";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getDocuments,
  uploadDocument,
  getPolicySpace,
  generateRules,
  getRules,
  deleteRule,
  toggleRuleStatus,
  deleteRulesByPolicySpace,
  UploadDocumentRequest,
  GenerateRulesRequest,
} from "@/lib/api";
import { useState, useRef } from "react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import moment from "moment";

export default function PolicySpacePage() {
  const params = useParams();
  const policySpaceId = params["policy-space-id"] as string;
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadDescription, setUploadDescription] = useState("");
  const [selectedDocument, setSelectedDocument] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState<string[]>([]);
  const [showGenerationProgress, setShowGenerationProgress] = useState(true);
  const [currentStep, setCurrentStep] = useState<string>("");
  const [estimatedRules, setEstimatedRules] = useState<number>(0);
  const [showDeleteAllDialog, setShowDeleteAllDialog] = useState(false);
  const [expandedRules, setExpandedRules] = useState<Set<string>>(new Set());

  // Fetch policy space details
  const { data: policySpace, isLoading: isLoadingSpace } = useQuery({
    queryKey: ["policy-space", policySpaceId],
    queryFn: () => getPolicySpace(policySpaceId),
  });

  // Fetch documents for this policy space
  const {
    data: documents,
    isLoading: isLoadingDocuments,
    error: documentsError,
  } = useQuery({
    queryKey: ["documents", policySpaceId],
    queryFn: () => getDocuments(policySpaceId),
  });

  // Fetch rules for this policy space
  const {
    data: rules,
    isLoading: isLoadingRules,
    error: rulesError,
  } = useQuery({
    queryKey: ["rules", policySpaceId],
    queryFn: () => getRules(policySpaceId),
  });

  // Upload document mutation
  const uploadMutation = useMutation({
    mutationFn: (data: UploadDocumentRequest) =>
      uploadDocument(policySpaceId, data),
    onSuccess: () => {
      // Invalidate and refetch documents
      queryClient.invalidateQueries({ queryKey: ["documents", policySpaceId] });
      setShowUploadDialog(false);
      setSelectedFile(null);
      setUploadDescription("");
    },
  });

  // Delete rule mutation
  const deleteRuleMutation = useMutation({
    mutationFn: deleteRule,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rules", policySpaceId] });
    },
  });

  // Toggle rule status mutation
  const toggleRuleMutation = useMutation({
    mutationFn: toggleRuleStatus,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rules", policySpaceId] });
    },
  });

  // Delete all rules mutation
  const deleteAllRulesMutation = useMutation({
    mutationFn: () => deleteRulesByPolicySpace(policySpaceId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rules", policySpaceId] });
    },
  });

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setShowUploadDialog(true);
    }
  };

  const handleUpload = () => {
    if (selectedFile) {
      uploadMutation.mutate({
        file: selectedFile,
        created_by: "current-user", // TODO: Replace with actual user
        description: uploadDescription || undefined,
      });
    }
  };

  const handleGenerateRules = async () => {
    if (!selectedDocument) return;

    setIsGenerating(true);
    setGenerationProgress([]);
    setCurrentStep("Initializing...");
    setEstimatedRules(0);

    try {
      const request: GenerateRulesRequest = {
        document_id: selectedDocument,
        generated_by: "current-user", // TODO: Replace with actual user
        rule_type: "compliance", // Default type
        severity: "medium", // Default severity
      };

      await generateRules(request, (chunk) => {
        // Add to progress log
        setGenerationProgress((prev) => [...prev, chunk]);

        // Update current step for real-time display
        if (chunk.includes("🔄 Processing AI chunk")) {
          const chunkMatch = chunk.match(/chunk (\d+)/);
          const charMatch = chunk.match(/\((\d+) chars\)/);
          if (chunkMatch) {
            const charInfo = charMatch
              ? ` (${charMatch[1]} chars processed)`
              : "";
            setCurrentStep(
              `Receiving AI response - chunk ${chunkMatch[1]}${charInfo}`
            );
          }
        } else if (chunk.includes("�")) {
          setCurrentStep(chunk.replace("🔍 ", ""));
        } else if (chunk.includes("�📋 Successfully generated")) {
          const rulesMatch = chunk.match(/(\d+) compliance rules/);
          if (rulesMatch) {
            setEstimatedRules(parseInt(rulesMatch[1]));
            setCurrentStep(
              `Successfully generated ${rulesMatch[1]} compliance rules!`
            );
          }
        } else if (chunk.includes("✅ Generation completed")) {
          setCurrentStep("Finalizing and saving to database...");
        } else if (chunk.includes("❌ Error")) {
          setCurrentStep("Error occurred during generation");
        } else if (chunk.match(/^\s*\d+\./)) {
          // Individual rule being processed (trim long names)
          const ruleName =
            chunk.length > 80 ? chunk.substring(0, 80) + "..." : chunk;
          setCurrentStep(`Processed: ${ruleName}`);
        }
      });

      // Refresh rules list after generation
      queryClient.invalidateQueries({ queryKey: ["rules", policySpaceId] });
      setSelectedDocument(null);
      setCurrentStep("Completed! Rules added to database.");
    } catch (error) {
      console.error("Failed to generate rules:", error);
      setCurrentStep("Error: Failed to generate rules");
    } finally {
      setTimeout(() => {
        setIsGenerating(false);
        setCurrentStep("");
        setEstimatedRules(0);
      }, 2000); // Show completion state for 2 seconds
    }
  };

  const handleDeleteRule = (ruleId: string) => {
    if (confirm("Are you sure you want to delete this rule?")) {
      deleteRuleMutation.mutate(ruleId);
    }
  };

  const handleToggleRule = (ruleId: string) => {
    toggleRuleMutation.mutate(ruleId);
  };

  const handleDeleteAllRules = () => {
    setShowDeleteAllDialog(true);
  };

  const confirmDeleteAllRules = () => {
    deleteAllRulesMutation.mutate();
    setShowDeleteAllDialog(false);
  };

  const getSeverityColor = (severity: string) => {
    switch (severity.toLowerCase()) {
      case "critical":
        return "bg-red-100 text-red-800";
      case "high":
        return "bg-orange-100 text-orange-800";
      case "medium":
        return "bg-yellow-100 text-yellow-800";
      case "low":
        return "bg-green-100 text-green-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case "suitability_violation":
        return "bg-red-100 text-red-800";
      case "disclosure_failure":
        return "bg-orange-100 text-orange-800";
      case "conflict_of_interest":
        return "bg-yellow-100 text-yellow-800";
      case "elderly_abuse":
        return "bg-red-100 text-red-800";
      case "unauthorized_trading":
        return "bg-purple-100 text-purple-800";
      case "misrepresentation":
        return "bg-pink-100 text-pink-800";
      case "churning":
        return "bg-indigo-100 text-indigo-800";
      case "best_interest_violation":
        return "bg-red-100 text-red-800";
      case "unsuitable_recommendation":
        return "bg-orange-100 text-orange-800";
      case "inadequate_documentation":
        return "bg-blue-100 text-blue-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const toggleRuleExpansion = (ruleId: string) => {
    const newExpanded = new Set(expandedRules);
    if (newExpanded.has(ruleId)) {
      newExpanded.delete(ruleId);
    } else {
      newExpanded.add(ruleId);
    }
    setExpandedRules(newExpanded);
  };

  return (
    <>
      <header className="flex h-16 shrink-0 items-center gap-2">
        <div className="flex items-center gap-2 px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator
            orientation="vertical"
            className="mr-2 data-[orientation=vertical]:h-4"
          />
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem className="hidden md:block">
                <BreadcrumbLink href="/">Dashboard</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator className="hidden md:block" />
              <BreadcrumbItem>
                <BreadcrumbLink href="/policies">
                  Policy Management
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator className="hidden md:block" />
              <BreadcrumbItem>
                <BreadcrumbPage>{policySpaceId}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
      </header>
      <div className="flex flex-1 flex-col gap-4 p-4 pt-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/policies">
              <Button variant="outline" size="sm">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Policies
              </Button>
            </Link>
            <div>
              <h1 className="text-3xl font-bold">
                {isLoadingSpace
                  ? "Loading..."
                  : policySpace?.name || "Policy Space"}
              </h1>
              <p className="text-muted-foreground mt-2">
                {policySpace?.description || `ID: ${policySpaceId}`}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileSelect}
              className="hidden"
              accept=".pdf,.doc,.docx,.txt,.md"
            />
            <Button onClick={() => fileInputRef.current?.click()}>
              <Upload className="mr-2 h-4 w-4" />
              Upload Document
            </Button>
          </div>
        </div>

        <div className="grid gap-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Documents in {policySpace?.name || policySpaceId}
                </CardTitle>
                {selectedDocument && (
                  <Button
                    onClick={handleGenerateRules}
                    disabled={isGenerating}
                    className="bg-blue-600 hover:bg-blue-700"
                  >
                    {isGenerating && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Generate Rules
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {isLoadingDocuments && (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  <span className="ml-2 text-muted-foreground">
                    Loading documents...
                  </span>
                </div>
              )}

              {documentsError && (
                <div className="text-center py-8 text-red-600">
                  <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Failed to load documents</p>
                </div>
              )}

              {!isLoadingDocuments && !documentsError && documents && (
                <RadioGroup
                  value={selectedDocument || ""}
                  onValueChange={setSelectedDocument}
                >
                  {documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent/50 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <RadioGroupItem value={doc.id} />
                        <FileText className="h-4 w-4 text-muted-foreground" />
                        <div>
                          <p className="font-medium">{doc.name}</p>
                          <p className="text-sm text-muted-foreground">
                            Uploaded{" "}
                            {moment(doc.created_at).format("MMM D, YYYY")} by{" "}
                            {doc.created_by}
                            {doc.description && ` • ${doc.description}`}
                          </p>
                        </div>
                      </div>
                      <Button variant="outline" size="sm">
                        View
                      </Button>
                    </div>
                  ))}
                </RadioGroup>
              )}

              {!isLoadingDocuments &&
                !documentsError &&
                (!documents || documents.length === 0) && (
                  <div className="text-center py-8 text-muted-foreground">
                    <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No documents uploaded to this policy space yet</p>
                    <p className="text-sm mt-2">
                      Upload your first document to get started
                    </p>
                  </div>
                )}

              {isGenerating && (
                <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-medium text-blue-900">
                      🤖 AI is Generating Rules...
                    </h4>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setShowGenerationProgress(!showGenerationProgress)
                      }
                      className="text-blue-700 hover:text-blue-800 p-1"
                    >
                      {showGenerationProgress ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                      <span className="ml-1 text-xs">
                        {showGenerationProgress ? "Hide" : "Show"} Details (
                        {generationProgress.length} steps)
                      </span>
                    </Button>
                  </div>

                  {/* Real-time status display */}
                  <div className="bg-white border border-blue-200 rounded p-3 mb-3">
                    <div className="flex items-center gap-3">
                      <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                      <div className="flex-1">
                        <div className="font-medium text-blue-900">
                          {currentStep || "Preparing to generate rules..."}
                        </div>
                        {estimatedRules > 0 && (
                          <div className="text-sm text-blue-700 mt-1">
                            📊 Expected {estimatedRules} compliance rules
                          </div>
                        )}
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-medium text-blue-800">
                          {generationProgress.length} steps
                        </div>
                        <div className="text-xs text-blue-600">
                          {new Date().toLocaleTimeString()}
                        </div>
                      </div>
                    </div>
                  </div>

                  {showGenerationProgress && generationProgress.length > 0 && (
                    <div className="bg-white border border-blue-200 rounded p-3 max-h-80 overflow-y-auto">
                      <div className="space-y-2">
                        {generationProgress.slice(-20).map((chunk, index) => {
                          const isError = chunk.includes("❌");
                          const isSuccess = chunk.includes("✅");
                          const isProgress = chunk.includes("🔄");
                          const isParsing = chunk.includes("🔍");
                          const isRule = chunk.match(/^\s*\d+\./);
                          const isGenerated = chunk.includes("📋");

                          return (
                            <div
                              key={generationProgress.length - 20 + index}
                              className={`text-sm border-l-2 pl-3 py-1 ${
                                isError
                                  ? "border-red-400 bg-red-50 text-red-800"
                                  : isSuccess
                                  ? "border-green-400 bg-green-50 text-green-800"
                                  : isProgress
                                  ? "border-blue-400 bg-blue-50 text-blue-800"
                                  : isParsing
                                  ? "border-yellow-400 bg-yellow-50 text-yellow-800"
                                  : isGenerated
                                  ? "border-green-400 bg-green-50 text-green-800"
                                  : isRule
                                  ? "border-purple-400 bg-purple-50 text-purple-800"
                                  : "border-gray-300 bg-gray-50 text-gray-700"
                              }`}
                            >
                              <span className="text-xs opacity-70 mr-2">
                                {new Date().toLocaleTimeString()}
                              </span>
                              <span className="font-mono text-sm">{chunk}</span>
                            </div>
                          );
                        })}
                      </div>

                      {generationProgress.length > 20 && (
                        <div className="mt-2 pt-2 border-t border-blue-200 text-center">
                          <span className="text-xs text-blue-600">
                            Showing last 20 of {generationProgress.length} steps
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <Separator />

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Bot className="h-5 w-5" />
                  AI Generated Rules for {policySpace?.name || policySpaceId}
                </CardTitle>
                {rules && rules.length > 0 && (
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleDeleteAllRules}
                    disabled={deleteAllRulesMutation.isPending}
                  >
                    {deleteAllRulesMutation.isPending && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Delete All Rules
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {isLoadingRules && (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  <span className="ml-2 text-muted-foreground">
                    Loading rules...
                  </span>
                </div>
              )}

              {rulesError && (
                <div className="text-center py-8 text-red-600">
                  <Bot className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Failed to load rules</p>
                </div>
              )}

              {!isLoadingRules && !rulesError && rules && (
                <div className="space-y-4">
                  {rules.map((rule) => {
                    const isExpanded = expandedRules.has(rule.id);
                    const ruleContent = rule.rule_content as any; // Type assertion for detailed rule content

                    return (
                      <div
                        key={rule.id}
                        className={`border rounded-lg transition-all duration-200 ${
                          !rule.is_active ? "opacity-60 bg-gray-50" : "bg-white"
                        } ${
                          isExpanded ? "shadow-lg" : "shadow-sm hover:shadow-md"
                        }`}
                      >
                        {/* Header Section */}
                        <div className="p-4 space-y-3">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <h3 className="font-semibold text-lg text-gray-900">
                                {rule.rule_name}
                              </h3>
                              <p className="text-sm text-gray-600 mt-1">
                                {rule.rule_description}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 ml-4">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => toggleRuleExpansion(rule.id)}
                                className="text-gray-500 hover:text-gray-700"
                              >
                                {isExpanded ? (
                                  <ChevronDown className="h-4 w-4" />
                                ) : (
                                  <ChevronRight className="h-4 w-4" />
                                )}
                                <Eye className="h-4 w-4 ml-1" />
                              </Button>
                            </div>
                          </div>

                          {/* Tags and Status Row */}
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`text-xs px-2 py-1 rounded-full font-medium ${getSeverityColor(
                                  rule.severity
                                )}`}
                              >
                                {rule.severity.toUpperCase()}
                              </span>
                              <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-full font-medium">
                                {rule.rule_type}
                              </span>
                              {ruleContent?.category && (
                                <span
                                  className={`text-xs px-2 py-1 rounded-full font-medium ${getCategoryColor(
                                    ruleContent.category
                                  )}`}
                                >
                                  {ruleContent.category
                                    .replace(/_/g, " ")
                                    .toUpperCase()}
                                </span>
                              )}
                              <span
                                className={`text-xs px-2 py-1 rounded-full font-medium ${
                                  rule.is_active
                                    ? "bg-green-100 text-green-800"
                                    : "bg-gray-100 text-gray-800"
                                }`}
                              >
                                {rule.is_active ? "ACTIVE" : "INACTIVE"}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleToggleRule(rule.id)}
                                disabled={toggleRuleMutation.isPending}
                              >
                                {rule.is_active ? "Disable" : "Enable"}
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleDeleteRule(rule.id)}
                                disabled={deleteRuleMutation.isPending}
                                className="text-red-600 hover:text-red-700 hover:bg-red-50"
                              >
                                Delete
                              </Button>
                            </div>
                          </div>

                          {/* Metadata */}
                          <div className="flex justify-between items-center text-xs text-gray-500 pt-2 border-t">
                            <span>
                              Generated{" "}
                              {moment(rule.created_at).format("MMM D, YYYY")} by{" "}
                              {rule.generated_by}
                            </span>
                            <span>
                              Updated{" "}
                              {moment(rule.updated_at).format("MMM D, YYYY")}
                            </span>
                          </div>
                        </div>

                        {/* Expanded Details Section */}
                        {isExpanded && ruleContent && (
                          <div className="border-t bg-gray-50 p-4 space-y-6">
                            {/* Violation Message */}
                            {ruleContent.violation_message && (
                              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                                <div className="flex items-center gap-2 mb-2">
                                  <AlertTriangle className="h-5 w-5 text-red-600" />
                                  <h4 className="font-semibold text-red-900">
                                    Violation Alert
                                  </h4>
                                </div>
                                <p className="text-red-800 text-sm">
                                  {ruleContent.violation_message}
                                </p>
                              </div>
                            )}

                            {/* Detection Criteria */}
                            {ruleContent.detection_criteria &&
                              Array.isArray(ruleContent.detection_criteria) && (
                                <div>
                                  <div className="flex items-center gap-2 mb-3">
                                    <Target className="h-5 w-5 text-blue-600" />
                                    <h4 className="font-semibold text-gray-900">
                                      Detection Criteria
                                    </h4>
                                  </div>
                                  <div className="space-y-3">
                                    {ruleContent.detection_criteria.map(
                                      (criteria: any, index: number) => (
                                        <div
                                          key={index}
                                          className="bg-white border rounded-lg p-3"
                                        >
                                          <div className="flex items-center justify-between mb-2">
                                            <span className="font-medium text-gray-900">
                                              "{criteria.trigger_phrase}"
                                            </span>
                                            {criteria.confidence_threshold && (
                                              <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
                                                {Math.round(
                                                  criteria.confidence_threshold *
                                                    100
                                                )}
                                                % confidence
                                              </span>
                                            )}
                                          </div>
                                          <p className="text-sm text-gray-600 mb-1">
                                            <strong>Context:</strong>{" "}
                                            {criteria.context_required}
                                          </p>
                                          {criteria.description && (
                                            <p className="text-sm text-gray-600">
                                              <strong>Description:</strong>{" "}
                                              {criteria.description}
                                            </p>
                                          )}
                                        </div>
                                      )
                                    )}
                                  </div>
                                </div>
                              )}

                            {/* Red Flags */}
                            {ruleContent.red_flags &&
                              Array.isArray(ruleContent.red_flags) &&
                              ruleContent.red_flags.length > 0 && (
                                <div>
                                  <div className="flex items-center gap-2 mb-3">
                                    <Flag className="h-5 w-5 text-red-600" />
                                    <h4 className="font-semibold text-gray-900">
                                      Red Flags
                                    </h4>
                                  </div>
                                  <div className="grid gap-2">
                                    {ruleContent.red_flags.map(
                                      (flag: string, index: number) => (
                                        <div
                                          key={index}
                                          className="bg-red-50 border border-red-200 rounded p-2"
                                        >
                                          <span className="text-red-800 text-sm">
                                            • {flag}
                                          </span>
                                        </div>
                                      )
                                    )}
                                  </div>
                                </div>
                              )}

                            {/* Violation Indicators */}
                            {ruleContent.violation_indicators &&
                              Array.isArray(ruleContent.violation_indicators) &&
                              ruleContent.violation_indicators.length > 0 && (
                                <div>
                                  <div className="flex items-center gap-2 mb-3">
                                    <Shield className="h-5 w-5 text-orange-600" />
                                    <h4 className="font-semibold text-gray-900">
                                      Violation Indicators
                                    </h4>
                                  </div>
                                  <div className="grid gap-2">
                                    {ruleContent.violation_indicators.map(
                                      (indicator: string, index: number) => (
                                        <div
                                          key={index}
                                          className="bg-orange-50 border border-orange-200 rounded p-2"
                                        >
                                          <span className="text-orange-800 text-sm">
                                            • {indicator}
                                          </span>
                                        </div>
                                      )
                                    )}
                                  </div>
                                </div>
                              )}

                            {/* Regulatory Reference and Recommended Action */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              {ruleContent.regulatory_reference && (
                                <div>
                                  <div className="flex items-center gap-2 mb-2">
                                    <BookOpen className="h-4 w-4 text-blue-600" />
                                    <h5 className="font-medium text-gray-900">
                                      Regulatory Reference
                                    </h5>
                                  </div>
                                  <div className="bg-blue-50 border border-blue-200 rounded p-3">
                                    <p className="text-blue-800 text-sm">
                                      {ruleContent.regulatory_reference}
                                    </p>
                                  </div>
                                </div>
                              )}

                              {ruleContent.recommended_action && (
                                <div>
                                  <div className="flex items-center gap-2 mb-2">
                                    <Target className="h-4 w-4 text-green-600" />
                                    <h5 className="font-medium text-gray-900">
                                      Recommended Action
                                    </h5>
                                  </div>
                                  <div className="bg-green-50 border border-green-200 rounded p-3">
                                    <p className="text-green-800 text-sm">
                                      {ruleContent.recommended_action}
                                    </p>
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* Raw Rule Content (Developer Info) */}
                            <details className="mt-4">
                              <summary className="cursor-pointer text-sm text-gray-500 hover:text-gray-700">
                                🔧 View Raw Rule Data (Technical)
                              </summary>
                              <div className="mt-2 bg-gray-100 border rounded p-3 overflow-auto">
                                <pre className="text-xs text-gray-700">
                                  {JSON.stringify(ruleContent, null, 2)}
                                </pre>
                              </div>
                            </details>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {!isLoadingRules &&
                !rulesError &&
                (!rules || rules.length === 0) && (
                  <div className="text-center py-8 text-muted-foreground">
                    <Bot className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No rules generated for this policy space yet</p>
                    <p className="text-sm mt-2">
                      Select a document and click &quot;Generate Rules&quot; to
                      create AI-powered rules
                    </p>
                  </div>
                )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Upload Dialog */}
      <Dialog open={showUploadDialog} onOpenChange={setShowUploadDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upload Document</DialogTitle>
            <DialogDescription>
              Upload a document to {policySpace?.name || policySpaceId}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Selected File</Label>
              <p className="text-sm text-muted-foreground mt-1">
                {selectedFile?.name} (
                {selectedFile ? Math.round(selectedFile.size / 1024) : 0} KB)
              </p>
            </div>
            <div>
              <Label htmlFor="description">Description (Optional)</Label>
              <Textarea
                id="description"
                placeholder="Describe what this document contains..."
                value={uploadDescription}
                onChange={(e) => setUploadDescription(e.target.value)}
                className="mt-1"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowUploadDialog(false);
                setSelectedFile(null);
                setUploadDescription("");
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleUpload}
              disabled={!selectedFile || uploadMutation.isPending}
            >
              {uploadMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Upload
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete All Rules Confirmation Dialog */}
      <Dialog open={showDeleteAllDialog} onOpenChange={setShowDeleteAllDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete All Rules</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete ALL rules for this policy space?
              This action cannot be undone and will permanently remove all
              generated rules.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-red-500 rounded-full" />
                <span className="text-sm font-medium text-red-800">
                  Warning: This action is irreversible
                </span>
              </div>
              <p className="text-sm text-red-700 mt-2">
                All rules in &quot;{policySpace?.name || policySpaceId}&quot;
                will be permanently deleted. You will need to regenerate them
                from your documents.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowDeleteAllDialog(false)}
              disabled={deleteAllRulesMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDeleteAllRules}
              disabled={deleteAllRulesMutation.isPending}
            >
              {deleteAllRulesMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Delete All Rules
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
