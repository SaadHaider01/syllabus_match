import React, { useState, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useToast } from '@/hooks/use-toast';
import { Upload, FileText, Download, Brain, History, BookOpen, CircleHelp as HelpCircle, Settings, ChartBar as BarChart3, CircleCheck as CheckCircle, CircleAlert as AlertCircle, Zap, GraduationCap, Play, Loader as Loader2, Info } from 'lucide-react';
import { analyzeQuestions, uploadPDF, getModules } from '@/lib/api';
import { saveAnalysisResult, getAnalysisHistory, saveFeedback } from '@/lib/supabase';

const SyllabusAnalyzer = () => {
  const [syllabusText, setSyllabusText] = useState('');
  const [modules, setModules] = useState([]);
  const [questions, setQuestions] = useState('');
  const [questionsFileName, setQuestionsFileName] = useState('');
  const [syllabusFileName, setSyllabusFileName] = useState('');
  const [threshold, setThreshold] = useState([0.50]);
  const [results, setResults] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isModelLoaded, setIsModelLoaded] = useState(false);
  const [analysisHistory, setAnalysisHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const { toast } = useToast();

  const handleSyllabusUpload = useCallback(async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsLoading(true);
    try {
      if (file.type === 'application/pdf') {
        const result = await uploadPDF(file);
        setSyllabusText(result.text);
        setSyllabusFileName(file.name);
        toast({
          title: "Syllabus Uploaded Successfully",
          description: `Extracted ${result.length} characters from ${file.name}`,
        });
      } else {
        const text = await file.text();
        setSyllabusText(text);
        setSyllabusFileName(file.name);
        toast({
          title: "Syllabus Uploaded Successfully",
          description: `Loaded content from ${file.name}`,
        });
      }
    } catch (error) {
      toast({
        title: "Upload Failed",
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
      setQuestionsFileName(file.name);
      toast({
        title: "Questions Uploaded Successfully",
        description: `Loaded questions from ${file.name}`,
      });
    } catch (error) {
      toast({
        title: "Upload Failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  const loadModel = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'}/health`);
      if (response.ok) {
        setIsModelLoaded(true);
        toast({
          title: "AI Model Ready",
          description: "Advanced semantic analysis model loaded successfully",
        });
      } else {
        throw new Error('Backend not responding');
      }
    } catch (error) {
      toast({
        title: "Model Loading Failed",
        description: "Please ensure the Flask backend is running",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  const extractModules = useCallback(async () => {
    if (!syllabusText.trim()) return;

    setIsLoading(true);
    try {
      const result = await getModules(syllabusText);
      setModules(result.modules);
      toast({
        title: "Modules Extracted",
        description: `Identified ${result.modules.length} modules from syllabus`,
      });
    } catch (error) {
      toast({
        title: "Extraction Failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [syllabusText, toast]);

  const analyzeQuestionsHandler = useCallback(async () => {
    if (!syllabusText.trim() || !questions.trim()) {
      toast({
        title: "Missing Input",
        description: "Please provide both syllabus and questions",
        variant: "destructive",
      });
      return;
    }

    if (!isModelLoaded) {
      toast({
        title: "Model Not Ready",
        description: "Please load the AI model first",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const questionList = questions.split('\n').filter(q => q.trim());
      const result = await analyzeQuestions(syllabusText, questionList, threshold[0]);

      setResults(result.analysis_results);
      setModules(result.modules);

      const analysisData = {
        syllabus_text: syllabusText,
        questions: questionList,
        threshold: threshold[0],
        results: result.analysis_results,
        modules: result.modules,
        created_at: new Date().toISOString()
      };

      await saveAnalysisResult(analysisData);

      toast({
        title: "Analysis Complete",
        description: `Analyzed ${questionList.length} questions across ${result.modules.length} modules`,
      });
    } catch (error) {
      toast({
        title: "Analysis Failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [syllabusText, questions, threshold, isModelLoaded, toast]);

  const updateModuleFeedback = useCallback(async (questionIndex, moduleIndex, feedback) => {
    const updatedResults = [...results];
    updatedResults[questionIndex].module_results[moduleIndex].feedback = feedback;
    setResults(updatedResults);

    try {
      await saveFeedback({
        question_index: questionIndex,
        module_index: moduleIndex,
        feedback: feedback,
        question_text: updatedResults[questionIndex].question,
        module_name: updatedResults[questionIndex].module_results[moduleIndex].module_name,
        created_at: new Date().toISOString()
      });
    } catch (error) {
      console.error('Error saving feedback:', error);
    }
  }, [results]);

  const exportResults = useCallback(() => {
    if (!results.length) return;

    const csvContent = results.map(result => {
      const moduleScores = result.module_results.map(mr => mr.score.toFixed(3)).join(',');
      return [
        `"${result.question}"`,
        moduleScores,
        `"${result.relevant_modules.join(', ')}"`,
        `"${result.module_results.filter(mr => mr.is_relevant).map(mr => mr.highlights.join('; ')).join(' | ')}"`,
      ].join(',');
    }).join('\n');

    const header = [
      'Question',
      ...modules.map((_, i) => `Module ${i + 1} Score`),
      'Relevant Modules',
      'Key Highlights'
    ].join(',');

    const blob = new Blob([header + '\n' + csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `syllabus-analysis-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [results, modules]);

  const loadAnalysisHistory = useCallback(async () => {
    try {
      const history = await getAnalysisHistory();
      setAnalysisHistory(history);
      setShowHistory(true);
    } catch (error) {
      toast({
        title: "Failed to Load History",
        description: "Unable to retrieve previous analyses",
        variant: "destructive",
      });
    }
  }, [toast]);

  const loadHistoryItem = useCallback((item) => {
    setSyllabusText(item.syllabus_text);
    setQuestions(item.questions.join('\n'));
    setThreshold([item.threshold]);
    setResults(item.results);
    setModules(item.modules);
    setShowHistory(false);
    toast({
      title: "Analysis Loaded",
      description: "Previous analysis restored successfully",
    });
  }, [toast]);

  const getAnalysisStats = () => {
    if (!results.length) return null;

    const totalQuestions = results.length;
    const relevantQuestions = results.filter(r => r.relevant_modules.length > 0).length;
    const avgRelevancy = results.reduce((acc, r) => {
      const maxScore = Math.max(...r.module_results.map(mr => mr.score));
      return acc + maxScore;
    }, 0) / totalQuestions;

    return {
      totalQuestions,
      relevantQuestions,
      irrelevantQuestions: totalQuestions - relevantQuestions,
      avgRelevancy: avgRelevancy * 100,
      coveragePercentage: (relevantQuestions / totalQuestions) * 100
    };
  };

  const stats = getAnalysisStats();

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Professional Header */}
      <div className="bg-white border-b shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-blue-600 rounded-lg">
                  <GraduationCap className="h-7 w-7 text-white" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">
                    Syllabus-Question Relevancy Analyzer
                  </h1>
                  <p className="text-sm text-slate-600 mt-0.5">
                    AI-powered semantic analysis for educational assessment
                  </p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 px-3 py-1.5">
                <Zap className="w-3.5 h-3.5 mr-1.5" />
                Enhanced Algorithm
              </Badge>
              <Button
                variant="outline"
                size="sm"
                onClick={loadAnalysisHistory}
                className="flex items-center gap-2"
              >
                <History className="w-4 h-4" />
                History
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-6 space-y-6">
        {/* Info Alert */}
        <Alert className="bg-blue-50 border-blue-200">
          <Info className="h-4 w-4 text-blue-600" />
          <AlertDescription className="text-blue-900 text-sm">
            This system uses advanced semantic matching with keyword weighting and concept overlap detection for accurate relevancy scoring. Lower threshold recommended (40-60%) for better coverage.
          </AlertDescription>
        </Alert>

        {/* Input Section - Full Width Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Syllabus Input */}
          <Card className="shadow-sm border-slate-200">
            <CardHeader className="bg-slate-50 border-b">
              <div className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-blue-600" />
                <div>
                  <CardTitle className="text-lg">Syllabus Content</CardTitle>
                  <CardDescription className="text-xs mt-1">Upload or paste course syllabus</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              <div className="border-2 border-dashed border-slate-300 rounded-lg p-4 text-center bg-slate-50 hover:bg-slate-100 transition-colors">
                <BookOpen className="mx-auto h-8 w-8 text-slate-400 mb-2" />
                <Input
                  type="file"
                  accept=".pdf,.txt"
                  onChange={handleSyllabusUpload}
                  className="text-sm"
                  disabled={isLoading}
                />
                {syllabusFileName && (
                  <Badge variant="secondary" className="mt-2">
                    <FileText className="w-3 h-3 mr-1" />
                    {syllabusFileName}
                  </Badge>
                )}
              </div>
              <Textarea
                placeholder="Or paste syllabus content here..."
                value={syllabusText}
                onChange={(e) => setSyllabusText(e.target.value)}
                className="min-h-[140px] text-sm font-mono"
                disabled={isLoading}
              />
              {syllabusText && (
                <Button
                  onClick={extractModules}
                  disabled={isLoading}
                  size="sm"
                  variant="outline"
                  className="w-full"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="animate-spin h-3.5 w-3.5 mr-2" />
                      Extracting Modules...
                    </>
                  ) : (
                    <>
                      <Brain className="w-3.5 h-3.5 mr-2" />
                      Extract Modules
                    </>
                  )}
                </Button>
              )}
            </CardContent>
          </Card>

          {/* Questions Input */}
          <Card className="shadow-sm border-slate-200">
            <CardHeader className="bg-slate-50 border-b">
              <div className="flex items-center gap-2">
                <HelpCircle className="h-5 w-5 text-emerald-600" />
                <div>
                  <CardTitle className="text-lg">Questions to Analyze</CardTitle>
                  <CardDescription className="text-xs mt-1">Upload or enter questions (one per line)</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-4 space-y-3">
              <div className="border-2 border-dashed border-slate-300 rounded-lg p-4 text-center bg-slate-50 hover:bg-slate-100 transition-colors">
                <HelpCircle className="mx-auto h-8 w-8 text-slate-400 mb-2" />
                <Input
                  type="file"
                  accept=".pdf,.txt"
                  onChange={handleQuestionsUpload}
                  className="text-sm"
                  disabled={isLoading}
                />
                {questionsFileName && (
                  <Badge variant="secondary" className="mt-2">
                    <FileText className="w-3 h-3 mr-1" />
                    {questionsFileName}
                  </Badge>
                )}
              </div>
              <Textarea
                placeholder="Enter questions here (one per line)..."
                value={questions}
                onChange={(e) => setQuestions(e.target.value)}
                className="min-h-[140px] text-sm font-mono"
                disabled={isLoading}
              />
              {questions && (
                <div className="text-xs text-slate-600 font-medium">
                  {questions.split('\n').filter(q => q.trim()).length} questions loaded
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Analysis Control Panel */}
        <Card className="shadow-sm border-slate-200">
          <CardHeader className="bg-slate-50 border-b">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Settings className="h-5 w-5 text-slate-600" />
                <CardTitle className="text-lg">Analysis Configuration</CardTitle>
              </div>
              {stats && (
                <Button onClick={exportResults} size="sm" variant="outline">
                  <Download className="w-3.5 h-3.5 mr-2" />
                  Export Results
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="p-6">
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              {/* Threshold Control */}
              <div className="lg:col-span-1">
                <label className="block text-sm font-semibold mb-3 text-slate-700">
                  Relevancy Threshold
                </label>
                <div className="text-3xl font-bold text-blue-600 mb-2">
                  {(threshold[0] * 100).toFixed(0)}%
                </div>
                <Slider
                  value={threshold}
                  onValueChange={setThreshold}
                  max={1}
                  min={0.1}
                  step={0.05}
                  className="w-full mb-2"
                  disabled={isLoading}
                />
                <div className="flex justify-between text-xs text-slate-500">
                  <span>10%</span>
                  <span>100%</span>
                </div>
              </div>

              {/* Status Panel */}
              <div className="lg:col-span-2">
                <label className="block text-sm font-semibold mb-3 text-slate-700">
                  System Status
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
                    <div className="text-xs text-slate-600 mb-1">Syllabus</div>
                    <Badge variant={syllabusText ? "default" : "secondary"} className="text-xs">
                      {syllabusText ? "Loaded" : "Not Loaded"}
                    </Badge>
                  </div>
                  <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
                    <div className="text-xs text-slate-600 mb-1">Questions</div>
                    <Badge variant={questions ? "default" : "secondary"} className="text-xs">
                      {questions ? `${questions.split('\n').filter(q => q.trim()).length} Ready` : "Not Loaded"}
                    </Badge>
                  </div>
                  <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
                    <div className="text-xs text-slate-600 mb-1">AI Model</div>
                    <Badge variant={isModelLoaded ? "default" : "secondary"} className="text-xs">
                      {isModelLoaded ? "Ready" : "Not Loaded"}
                    </Badge>
                  </div>
                  <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
                    <div className="text-xs text-slate-600 mb-1">Modules</div>
                    <Badge variant={modules.length > 0 ? "default" : "secondary"} className="text-xs">
                      {modules.length > 0 ? `${modules.length} Found` : "None"}
                    </Badge>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="lg:col-span-1">
                <label className="block text-sm font-semibold mb-3 text-slate-700">
                  Actions
                </label>
                <div className="space-y-2">
                  <Button
                    onClick={loadModel}
                    disabled={isLoading || isModelLoaded}
                    className="w-full bg-slate-700 hover:bg-slate-800"
                    size="sm"
                  >
                    {isModelLoaded ? (
                      <>
                        <CheckCircle className="w-3.5 h-3.5 mr-2" />
                        Model Loaded
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 mr-2" />
                        Load Model
                      </>
                    )}
                  </Button>
                  <Button
                    onClick={analyzeQuestionsHandler}
                    disabled={isLoading || !syllabusText.trim() || !questions.trim() || !isModelLoaded}
                    className="w-full bg-blue-600 hover:bg-blue-700"
                    size="sm"
                  >
                    {isLoading && isModelLoaded ? (
                      <>
                        <Loader2 className="animate-spin h-3.5 w-3.5 mr-2" />
                        Analyzing...
                      </>
                    ) : (
                      <>
                        <Brain className="w-3.5 h-3.5 mr-2" />
                        Start Analysis
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Statistics Dashboard */}
        {stats && (
          <Card className="shadow-sm border-slate-200">
            <CardHeader className="bg-slate-50 border-b">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-slate-600" />
                <CardTitle className="text-lg">Analysis Statistics</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="p-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                  <div className="text-sm text-blue-600 font-medium mb-1">Total Questions</div>
                  <div className="text-3xl font-bold text-blue-700">{stats.totalQuestions}</div>
                </div>
                <div className="bg-emerald-50 rounded-lg p-4 border border-emerald-200">
                  <div className="text-sm text-emerald-600 font-medium mb-1">Relevant</div>
                  <div className="text-3xl font-bold text-emerald-700">{stats.relevantQuestions}</div>
                </div>
                <div className="bg-amber-50 rounded-lg p-4 border border-amber-200">
                  <div className="text-sm text-amber-600 font-medium mb-1">Not Relevant</div>
                  <div className="text-3xl font-bold text-amber-700">{stats.irrelevantQuestions}</div>
                </div>
                <div className="bg-violet-50 rounded-lg p-4 border border-violet-200">
                  <div className="text-sm text-violet-600 font-medium mb-1">Avg Relevancy</div>
                  <div className="text-3xl font-bold text-violet-700">{stats.avgRelevancy.toFixed(1)}%</div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Results Table */}
        {results.length > 0 && (
          <Card className="shadow-sm border-slate-200">
            <CardHeader className="bg-slate-50 border-b">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-5 w-5 text-slate-600" />
                  <div>
                    <CardTitle className="text-lg">Detailed Analysis Results</CardTitle>
                    <CardDescription className="text-xs mt-1">
                      Question-by-question relevancy assessment with semantic scoring
                    </CardDescription>
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50">
                      <TableHead className="min-w-[300px] font-semibold text-slate-700">#</TableHead>
                      <TableHead className="min-w-[400px] font-semibold text-slate-700">Question</TableHead>
                      {modules.map((_, index) => (
                        <TableHead key={index} className="text-center min-w-[120px] font-semibold text-slate-700">
                          Module {index + 1}
                        </TableHead>
                      ))}
                      <TableHead className="min-w-[180px] font-semibold text-slate-700">Relevant Modules</TableHead>
                      <TableHead className="min-w-[120px] font-semibold text-slate-700">Feedback</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {results.map((result, questionIndex) => (
                      <TableRow key={questionIndex} className="hover:bg-slate-50">
                        <TableCell className="font-semibold text-slate-600">
                          Q{questionIndex + 1}
                        </TableCell>
                        <TableCell className="font-medium text-sm">
                          <div className="max-w-[400px]">
                            <p className="leading-relaxed">{result.question}</p>
                          </div>
                        </TableCell>

                        {result.module_results.map((moduleResult, moduleIndex) => (
                          <TableCell key={moduleIndex} className="text-center">
                            <div className="space-y-2">
                              <div className="text-lg font-bold text-slate-900">
                                {(moduleResult.score * 100).toFixed(1)}%
                              </div>
                              <Progress
                                value={moduleResult.score * 100}
                                className="h-2"
                              />
                              <Badge
                                variant={moduleResult.is_relevant ? "default" : "secondary"}
                                className={`text-xs ${moduleResult.is_relevant ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"}`}
                              >
                                {moduleResult.is_relevant ? "Relevant" : "Not Relevant"}
                              </Badge>
                            </div>
                          </TableCell>
                        ))}

                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {result.relevant_modules.length > 0 ? (
                              result.relevant_modules.map((module, index) => (
                                <Badge key={index} variant="outline" className="text-xs bg-emerald-50 text-emerald-700">
                                  {module}
                                </Badge>
                              ))
                            ) : (
                              <Badge variant="secondary" className="text-xs">None</Badge>
                            )}
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="flex flex-col gap-1">
                            {result.module_results.map((moduleResult, moduleIndex) => (
                              <div key={moduleIndex} className="flex gap-1">
                                <Button
                                  size="sm"
                                  variant={moduleResult.feedback === 'relevant' ? "default" : "outline"}
                                  onClick={() => updateModuleFeedback(questionIndex, moduleIndex, 'relevant')}
                                  className="text-xs px-2 h-6"
                                  title={`Module ${moduleIndex + 1}: Mark relevant`}
                                >
                                  M{moduleIndex + 1} ✓
                                </Button>
                                <Button
                                  size="sm"
                                  variant={moduleResult.feedback === 'not-relevant' ? "default" : "outline"}
                                  onClick={() => updateModuleFeedback(questionIndex, moduleIndex, 'not-relevant')}
                                  className="text-xs px-2 h-6"
                                  title={`Module ${moduleIndex + 1}: Mark not relevant`}
                                >
                                  ✗
                                </Button>
                              </div>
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
        )}

        {/* History Modal */}
        {showHistory && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <Card className="w-full max-w-4xl max-h-[80vh] overflow-hidden">
              <CardHeader className="bg-slate-50 border-b">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <History className="h-5 w-5 text-slate-600" />
                    <CardTitle className="text-lg">Analysis History</CardTitle>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setShowHistory(false)}>
                    Close
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-6 overflow-y-auto">
                <div className="space-y-3">
                  {analysisHistory.length > 0 ? (
                    analysisHistory.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between p-4 border rounded-lg hover:bg-slate-50 cursor-pointer"
                        onClick={() => loadHistoryItem(item)}
                      >
                        <div>
                          <div className="flex gap-2 mb-1">
                            <Badge variant="outline" className="text-xs">
                              {item.questions.length} questions
                            </Badge>
                            <Badge variant="outline" className="text-xs">
                              {item.modules.length} modules
                            </Badge>
                          </div>
                          <p className="text-xs text-slate-600">
                            {new Date(item.created_at).toLocaleString()}
                          </p>
                        </div>
                        <Button variant="ghost" size="sm">Load</Button>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-12 text-slate-500">
                      <History className="mx-auto h-16 w-16 mb-4 opacity-30" />
                      <p>No previous analyses</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
};

export default SyllabusAnalyzer;
