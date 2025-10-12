import React, { useState, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { FileText, Download, Upload, Sparkles, CheckCircle2, ArrowUpDown } from 'lucide-react';
import { analyzeQuestions, uploadPDF } from '@/lib/api';
import { saveAnalysisResult } from '@/lib/supabase';

const SyllabusAnalyzer = () => {
  const [syllabusTitle, setSyllabusTitle] = useState('');
  const [syllabusText, setSyllabusText] = useState('');
  const [questions, setQuestions] = useState('');
  const [threshold, setThreshold] = useState([0.75]);
  const [results, setResults] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('analyze');
  const { toast } = useToast();

  const handleSyllabusUpload = useCallback(async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsLoading(true);
    try {
      if (file.type === 'application/pdf') {
        const result = await uploadPDF(file);
        setSyllabusText(result.text);
        toast({
          title: "Syllabus uploaded successfully",
          description: `Extracted ${result.length} characters`,
        });
      } else {
        const text = await file.text();
        setSyllabusText(text);
        toast({
          title: "Syllabus loaded",
        });
      }
    } catch (error) {
      toast({
        title: "Upload failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  const handleQuestionsUpload = useCallback(async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsLoading(true);
    try {
      let text = '';
      if (file.type === 'application/pdf') {
        const result = await uploadPDF(file);
        text = result.text;
      } else {
        text = await file.text();
      }
      setQuestions(text);
      toast({
        title: "Questions loaded successfully",
      });
    } catch (error) {
      toast({
        title: "Upload failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  const loadSample = () => {
    setSyllabusTitle('Introduction to Machine Learning');
    setSyllabusText(`Module 1: Introduction to Machine Learning
Overview of AI and ML, types of machine learning (supervised, unsupervised, reinforcement learning).

Module 2: Linear Regression
Understanding linear regression, cost functions, gradient descent algorithm.

Module 3: Classification Algorithms
Logistic regression, decision trees, support vector machines.

Module 4: Neural Networks
Perceptrons, backpropagation, deep learning fundamentals.

Module 5: Model Evaluation
Cross-validation, confusion matrix, precision, recall, F1-score.`);
    setQuestions(`What is machine learning?\nExplain supervised learning.\nDescribe gradient descent algorithm.`);
    toast({
      title: "Sample data loaded",
    });
  };

  const analyzeQuestionsHandler = useCallback(async () => {
    if (!syllabusText.trim() || !questions.trim()) {
      toast({
        title: "Missing input",
        description: "Please provide both syllabus and questions",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const questionList = questions.split('\n').filter(q => q.trim());
      const result = await analyzeQuestions(syllabusText, questionList, threshold[0]);

      setResults(result.analysis_results);
      setActiveTab('results');

      await saveAnalysisResult({
        syllabus_text: syllabusText,
        questions: questionList,
        threshold: threshold[0],
        results: result.analysis_results,
        modules: result.modules,
        created_at: new Date().toISOString()
      });

      toast({
        title: "Analysis complete",
        description: `Analyzed ${questionList.length} questions`,
      });
    } catch (error) {
      toast({
        title: "Analysis failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [syllabusText, questions, threshold, toast]);

  const exportResults = useCallback(() => {
    if (!results.length) return;

    const csvContent = results.map(result => {
      const moduleScores = result.module_results.map(mr => mr.score.toFixed(3)).join(',');
      return [
        `"${result.question}"`,
        moduleScores,
        `"${result.relevant_modules.join(', ')}"`,
      ].join(',');
    }).join('\n');

    const header = [
      'Question',
      ...results[0].module_results.map((_, i) => `Module ${i + 1} Score`),
      'Relevant Modules'
    ].join(',');

    const blob = new Blob([header + '\n' + csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `syllabus-analysis-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [results]);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-indigo-600 rounded-xl flex items-center justify-center">
                <Sparkles className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Syllabus Match AI</h1>
                <p className="text-sm text-gray-600">Intelligent Question Relevancy Detection</p>
              </div>
            </div>
            <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 px-3 py-1">
              <CheckCircle2 className="w-4 h-4 mr-1" />
              SBERT Powered
            </Badge>
          </div>
        </div>
      </header>

      {/* Tabs */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex gap-8">
            <button
              onClick={() => setActiveTab('analyze')}
              className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'analyze'
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              Analyze Questions
            </button>
            <button
              onClick={() => setActiveTab('results')}
              className={`py-4 px-2 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'results'
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              Results
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        {activeTab === 'analyze' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left Column */}
            <div className="space-y-6">
              {/* Syllabus Input */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FileText className="w-5 h-5 text-indigo-600" />
                      <CardTitle className="text-lg">Syllabus Input</CardTitle>
                    </div>
                    <Button variant="outline" size="sm" onClick={loadSample}>
                      Load Sample
                    </Button>
                  </div>
                  <CardDescription>Enter your course syllabus or module content</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Syllabus Title
                    </label>
                    <Input
                      placeholder="e.g., Introduction to Machine Learning"
                      value={syllabusTitle}
                      onChange={(e) => setSyllabusTitle(e.target.value)}
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-sm font-medium text-gray-700">
                        Syllabus Content
                      </label>
                      <label className="cursor-pointer">
                        <input
                          type="file"
                          accept=".pdf,.txt"
                          onChange={handleSyllabusUpload}
                          className="hidden"
                        />
                        <Button variant="outline" size="sm" asChild>
                          <span>
                            <Upload className="w-4 h-4 mr-2" />
                            Upload File
                          </span>
                        </Button>
                      </label>
                    </div>
                    <Textarea
                      placeholder="Paste your syllabus content here or upload a .txt/.pdf file..."
                      value={syllabusText}
                      onChange={(e) => setSyllabusText(e.target.value)}
                      rows={10}
                      className="resize-none"
                    />
                    <p className="text-xs text-gray-500 mt-2">Supports: .txt and .pdf files</p>
                  </div>
                </CardContent>
              </Card>

              {/* Questions Input */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ArrowUpDown className="w-5 h-5 text-indigo-600" />
                      <CardTitle className="text-lg">Questions</CardTitle>
                    </div>
                    <label className="cursor-pointer">
                      <input
                        type="file"
                        accept=".pdf,.txt"
                        onChange={handleQuestionsUpload}
                        className="hidden"
                      />
                      <Button variant="outline" size="sm" asChild>
                        <span>
                          <Upload className="w-4 h-4 mr-2" />
                          Upload File
                        </span>
                      </Button>
                    </label>
                  </div>
                  <CardDescription>Enter questions (one per line)</CardDescription>
                </CardHeader>
                <CardContent>
                  <Textarea
                    placeholder="Enter questions here, one per line or upload a .txt/.pdf file...\n\nExample:\nWhat is machine learning?\nExplain supervised learning."
                    value={questions}
                    onChange={(e) => setQuestions(e.target.value)}
                    rows={10}
                    className="resize-none"
                  />
                  <p className="text-xs text-gray-500 mt-2">Supports: .txt and .pdf files</p>
                </CardContent>
              </Card>
            </div>

            {/* Right Column */}
            <div className="space-y-6">
              {/* Analysis Settings */}
              <Card className="bg-gradient-to-br from-indigo-500 to-purple-600 text-white border-0">
                <CardHeader>
                  <CardTitle className="text-white">Analysis Settings</CardTitle>
                  <CardDescription className="text-indigo-100">
                    Configure relevancy parameters
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="bg-indigo-600/50 rounded-lg p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-sm font-medium">Relevancy Threshold</label>
                      <div className="bg-white text-indigo-600 px-3 py-1 rounded font-bold">
                        {threshold[0].toFixed(2)}
                      </div>
                    </div>
                    <Slider
                      value={threshold}
                      onValueChange={setThreshold}
                      max={0.95}
                      min={0.5}
                      step={0.05}
                      className="py-2"
                    />
                    <div className="flex justify-between text-xs text-indigo-200">
                      <span>Low (0.5)</span>
                      <span>High (0.95)</span>
                    </div>
                    <p className="text-xs text-indigo-100">
                      Questions scoring above this threshold will be marked as relevant.
                    </p>
                  </div>

                  <div className="bg-indigo-600/30 rounded-lg p-4 space-y-2">
                    <h4 className="font-semibold text-sm mb-3">How it works:</h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
                        <span>Semantic analysis using SBERT</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
                        <span>Cosine similarity computation</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
                        <span>Explainable AI insights</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
                        <span>Teacher feedback loop</span>
                      </div>
                    </div>
                  </div>

                  <Button
                    onClick={analyzeQuestionsHandler}
                    disabled={isLoading || !syllabusText.trim() || !questions.trim()}
                    className="w-full bg-white text-indigo-600 hover:bg-indigo-50 font-semibold h-12"
                    size="lg"
                  >
                    {isLoading ? (
                      <>
                        <span className="animate-spin mr-2">⏳</span>
                        Analyzing...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-5 h-5 mr-2" />
                        Analyze Questions
                      </>
                    )}
                  </Button>
                </CardContent>
              </Card>

              {/* About Section */}
              <Card>
                <CardHeader>
                  <CardTitle>About Syllabus Match AI</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-gray-600">
                    This tool uses advanced AI to determine if questions align with your syllabus content.
                  </p>
                  <div>
                    <h4 className="font-semibold text-sm mb-2">Features:</h4>
                    <ul className="space-y-1 text-sm text-gray-600">
                      <li>• Sentence-BERT embeddings</li>
                      <li>• Semantic similarity analysis</li>
                      <li>• Keyword extraction</li>
                      <li>• Explainable results</li>
                      <li>• Feedback collection</li>
                    </ul>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        ) : (
          /* Results Tab */
          <div>
            {results.length > 0 ? (
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-xl">Analysis Results</CardTitle>
                      <CardDescription>
                        Detailed question-syllabus relevancy assessment
                      </CardDescription>
                    </div>
                    <Button onClick={exportResults} variant="outline">
                      <Download className="w-4 h-4 mr-2" />
                      Export CSV
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="min-w-[300px]">Question</TableHead>
                          {results[0]?.module_results.map((_, index) => (
                            <TableHead key={index} className="text-center">
                              Module {index + 1}
                            </TableHead>
                          ))}
                          <TableHead>Relevant Modules</TableHead>
                          <TableHead>Highlights</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {results.map((result, questionIndex) => (
                          <TableRow key={questionIndex}>
                            <TableCell className="font-medium">
                              {result.question}
                            </TableCell>
                            {result.module_results.map((moduleResult, moduleIndex) => (
                              <TableCell key={moduleIndex} className="text-center">
                                <div className="space-y-2">
                                  <div className="text-sm font-bold">
                                    {(moduleResult.score * 100).toFixed(1)}%
                                  </div>
                                  <Badge
                                    variant={moduleResult.is_relevant ? "default" : "secondary"}
                                    className="text-xs"
                                  >
                                    {moduleResult.is_relevant ? "✓" : "✗"}
                                  </Badge>
                                  <Progress
                                    value={moduleResult.score * 100}
                                    className="h-2"
                                  />
                                </div>
                              </TableCell>
                            ))}
                            <TableCell>
                              <div className="flex flex-wrap gap-1">
                                {result.relevant_modules.length > 0 ? (
                                  result.relevant_modules.map((module, index) => (
                                    <Badge key={index} variant="outline" className="text-xs">
                                      {module}
                                    </Badge>
                                  ))
                                ) : (
                                  <Badge variant="secondary" className="text-xs">
                                    None
                                  </Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-1">
                                {result.module_results
                                  .filter(mr => mr.is_relevant)
                                  .flatMap(mr => mr.highlights.slice(0, 3))
                                  .map((highlight, i) => (
                                    <Badge key={i} variant="outline" className="text-xs">
                                      {highlight}
                                    </Badge>
                                  ))}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="py-12 text-center">
                  <p className="text-gray-500">No results yet. Analyze some questions to see results here.</p>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default SyllabusAnalyzer;
