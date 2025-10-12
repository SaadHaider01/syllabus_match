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
import { Upload, FileText, Download, Brain, History, BookOpen, CircleHelp as HelpCircle, Settings, ChartBar as BarChart3, CircleCheck as CheckCircle, CircleAlert as AlertCircle, Zap, GraduationCap, Play, Loader as Loader2 } from 'lucide-react';
import { analyzeQuestions, uploadPDF, getModules } from '@/lib/api';
import { saveAnalysisResult, getAnalysisHistory, saveFeedback } from '@/lib/supabase';

const SyllabusAnalyzer = () => {
  const [syllabusText, setSyllabusText] = useState('');
  const [modules, setModules] = useState([]);
  const [questions, setQuestions] = useState('');
  const [questionsFileName, setQuestionsFileName] = useState('');
  const [syllabusFileName, setSyllabusFileName] = useState('');
  const [threshold, setThreshold] = useState([0.75]);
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
          title: "Syllabus PDF Uploaded",
          description: `Successfully extracted ${result.length} characters from ${file.name}`,
        });
      } else {
        const text = await file.text();
        setSyllabusText(text);
        setSyllabusFileName(file.name);
        toast({
          title: "Syllabus File Uploaded",
          description: `Successfully loaded content from ${file.name}`,
        });
      }
    } catch (error) {
      toast({
        title: "Upload Error",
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
        title: "Questions File Uploaded",
        description: `Successfully loaded questions from ${file.name}`,
      });
    } catch (error) {
      toast({
        title: "Upload Error",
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
      // Check if backend is running and load model
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'}/health`);
      if (response.ok) {
        setIsModelLoaded(true);
        toast({
          title: "Model Loaded Successfully",
          description: "AI model is ready for analysis",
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
        title: "Modules Extracted Successfully",
        description: `Identified ${result.modules.length} distinct modules in the syllabus`,
      });
    } catch (error) {
      toast({
        title: "Module Extraction Failed",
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
        title: "Missing Required Input",
        description: "Please provide both syllabus content and questions to analyze",
        variant: "destructive",
      });
      return;
    }

    if (!isModelLoaded) {
      toast({
        title: "Model Not Loaded",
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
      
      // Save to Supabase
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
        title: "Analysis Completed Successfully",
        description: `Analyzed ${questionList.length} questions across ${result.modules.length} modules with ${Math.round(threshold[0] * 100)}% threshold`,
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
        description: "Unable to retrieve analysis history from database",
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
      description: "Previous analysis has been restored successfully",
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
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      {/* Header */}
      <div className="bg-white shadow-sm border-b sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-xl shadow-lg">
                  <GraduationCap className="h-8 w-8 text-white" />
                </div>
                <div>
                  <h1 className="text-3xl font-bold text-gray-900">
                    AI Syllabus Analyzer
                  </h1>
                  <p className="text-sm text-gray-600">
                    B.Tech IT Final Year Project - Question-Syllabus Relevancy Assessment
                  </p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 px-3 py-1">
                <Zap className="w-4 h-4 mr-1" />
                AI Powered
              </Badge>
              <Button
                variant="outline"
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

      <div className="max-w-7xl mx-auto p-6">
        {/* Horizontal Layout - All sections in one row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          
          {/* Input & Upload Section */}
          <Card className="shadow-lg">
            <CardHeader className="bg-gradient-to-r from-blue-50 to-blue-100 rounded-t-lg">
              <div className="flex items-center gap-3">
                <Upload className="h-6 w-6 text-blue-600" />
                <div>
                  <CardTitle className="text-lg text-blue-900">
                    Input & Upload
                  </CardTitle>
                  <CardDescription className="text-blue-700">
                    Upload or paste content
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              {/* Syllabus Section */}
              <div className="space-y-3">
                <h4 className="font-semibold text-sm text-gray-700">Syllabus Content</h4>
                <div className="border-2 border-dashed border-blue-300 rounded-lg p-3 text-center bg-blue-50">
                  <BookOpen className="mx-auto h-6 w-6 text-blue-500 mb-2" />
                  <Input
                    type="file"
                    accept=".pdf,.txt,.doc,.docx"
                    onChange={handleSyllabusUpload}
                    className="mb-2 text-xs"
                    disabled={isLoading}
                  />
                  {syllabusFileName && (
                    <Badge variant="secondary" className="text-xs">
                      <FileText className="w-3 h-3 mr-1" />
                      {syllabusFileName}
                    </Badge>
                  )}
                </div>
                <Textarea
                  placeholder="Or paste syllabus content..."
                  value={syllabusText}
                  onChange={(e) => setSyllabusText(e.target.value)}
                  className="min-h-[120px] text-sm"
                  disabled={isLoading}
                />
                {syllabusText && (
                  <Button
                    onClick={extractModules}
                    disabled={isLoading}
                    size="sm"
                    className="w-full bg-blue-600 hover:bg-blue-700"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="animate-spin h-3 w-3 mr-1" />
                        Extracting...
                      </>
                    ) : (
                      <>
                        <Brain className="w-3 h-3 mr-1" />
                        Extract Modules
                      </>
                    )}
                  </Button>
                )}
              </div>

              {/* Questions Section */}
              <div className="space-y-3 border-t pt-4">
                <h4 className="font-semibold text-sm text-gray-700">Questions to Analyze</h4>
                <div className="border-2 border-dashed border-purple-300 rounded-lg p-3 text-center bg-purple-50">
                  <HelpCircle className="mx-auto h-6 w-6 text-purple-500 mb-2" />
                  <Input
                    type="file"
                    accept=".pdf,.txt,.doc,.docx"
                    onChange={handleQuestionsUpload}
                    className="mb-2 text-xs"
                    disabled={isLoading}
                  />
                  {questionsFileName && (
                    <Badge variant="secondary" className="text-xs">
                      <FileText className="w-3 h-3 mr-1" />
                      {questionsFileName}
                    </Badge>
                  )}
                </div>
                <Textarea
                  placeholder="Or enter questions (one per line):&#10;1. What are data structures?&#10;2. Explain algorithms..."
                  value={questions}
                  onChange={(e) => setQuestions(e.target.value)}
                  className="min-h-[120px] text-sm"
                  disabled={isLoading}
                />
                {questions && (
                  <div className="text-xs text-gray-500">
                    {questions.split('\n').filter(q => q.trim()).length} questions
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Analysis Settings Section */}
          <Card className="shadow-lg">
            <CardHeader className="bg-gradient-to-r from-emerald-50 to-emerald-100 rounded-t-lg">
              <div className="flex items-center gap-3">
                <Settings className="h-6 w-6 text-emerald-600" />
                <div>
                  <CardTitle className="text-lg text-emerald-900">
                    Analysis Settings
                  </CardTitle>
                  <CardDescription className="text-emerald-700">
                    Configure and start analysis
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2 text-gray-700">
                  Relevancy Threshold: {(threshold[0] * 100).toFixed(0)}%
                </label>
                <Slider
                  value={threshold}
                  onValueChange={setThreshold}
                  max={1}
                  min={0.1}
                  step={0.05}
                  className="w-full"
                  disabled={isLoading}
                />
                <div className="flex justify-between text-xs text-gray-500 mt-1">
                  <span>10%</span>
                  <span>100%</span>
                </div>
              </div>

              <div className="bg-gray-50 rounded-lg p-3">
                <h4 className="font-semibold text-gray-700 mb-2 text-sm">Status</h4>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">Syllabus:</span>
                    <Badge variant={syllabusText ? "default" : "secondary"} className="text-xs">
                      {syllabusText ? "Ready" : "Missing"}
                    </Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">Questions:</span>
                    <Badge variant={questions ? "default" : "secondary"} className="text-xs">
                      {questions ? `${questions.split('\n').filter(q => q.trim()).length} loaded` : "Missing"}
                    </Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">Model:</span>
                    <Badge variant={isModelLoaded ? "default" : "secondary"} className="text-xs">
                      {isModelLoaded ? "Loaded" : "Not Loaded"}
                    </Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-gray-600">Modules:</span>
                    <Badge variant={modules.length > 0 ? "default" : "secondary"} className="text-xs">
                      {modules.length > 0 ? `${modules.length} detected` : "None"}
                    </Badge>
                  </div>
                </div>
              </div>
              
              <div className="space-y-2">
                <Button 
                  onClick={loadModel} 
                  disabled={isLoading || isModelLoaded}
                  className="w-full bg-orange-600 hover:bg-orange-700 text-white"
                  size="sm"
                >
                  {isLoading && !isModelLoaded ? (
                    <>
                      <Loader2 className="animate-spin h-3 w-3 mr-1" />
                      Loading Model...
                    </>
                  ) : isModelLoaded ? (
                    <>
                      <CheckCircle className="w-3 h-3 mr-1" />
                      Model Loaded
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3 mr-1" />
                      Load Model
                    </>
                  )}
                </Button>
                
                <Button 
                  onClick={analyzeQuestionsHandler} 
                  disabled={isLoading || !syllabusText.trim() || !questions.trim() || !isModelLoaded}
                  className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white"
                  size="sm"
                >
                  {isLoading && isModelLoaded ? (
                    <>
                      <Loader2 className="animate-spin h-3 w-3 mr-1" />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <Brain className="w-3 h-3 mr-1" />
                      Start Analysis
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Results & Analytics Section */}
          <Card className="shadow-lg">
            <CardHeader className="bg-gradient-to-r from-purple-50 to-purple-100 rounded-t-lg">
              <div className="flex items-center gap-3">
                <BarChart3 className="h-6 w-6 text-purple-600" />
                <div>
                  <CardTitle className="text-lg text-purple-900">
                    Results & Analytics
                  </CardTitle>
                  <CardDescription className="text-purple-700">
                    Analysis overview
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-4">
              {stats ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="bg-blue-50 rounded-lg p-3 text-center">
                      <div className="text-lg font-bold text-blue-600">{stats.totalQuestions}</div>
                      <div className="text-xs text-blue-700">Total</div>
                    </div>
                    <div className="bg-green-50 rounded-lg p-3 text-center">
                      <div className="text-lg font-bold text-green-600">{stats.relevantQuestions}</div>
                      <div className="text-xs text-green-700">Relevant</div>
                    </div>
                    <div className="bg-red-50 rounded-lg p-3 text-center">
                      <div className="text-lg font-bold text-red-600">{stats.irrelevantQuestions}</div>
                      <div className="text-xs text-red-700">Irrelevant</div>
                    </div>
                    <div className="bg-purple-50 rounded-lg p-3 text-center">
                      <div className="text-lg font-bold text-purple-600">{stats.avgRelevancy.toFixed(1)}%</div>
                      <div className="text-xs text-purple-700">Avg Score</div>
                    </div>
                  </div>
                  
                  <Button 
                    onClick={exportResults}
                    variant="outline"
                    className="w-full"
                    size="sm"
                  >
                    <Download className="w-3 h-3 mr-1" />
                    Export CSV
                  </Button>
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <BarChart3 className="mx-auto h-12 w-12 mb-3 opacity-50" />
                  <p className="text-sm">No analysis results yet</p>
                  <p className="text-xs">Complete analysis to see results</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Detailed Results Table */}
        {results.length > 0 && (
          <Card className="shadow-lg">
            <CardHeader className="bg-gradient-to-r from-gray-50 to-gray-100 rounded-t-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <BarChart3 className="h-6 w-6 text-gray-600" />
                  <div>
                    <CardTitle className="text-xl text-gray-900">
                      Detailed Analysis Results
                    </CardTitle>
                    <CardDescription className="text-gray-700">
                      Comprehensive question-syllabus relevancy assessment
                    </CardDescription>
                  </div>
                </div>
                <Button onClick={exportResults} variant="outline">
                  <Download className="w-4 h-4 mr-2" />
                  Export CSV
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-gray-50">
                      <TableHead className="min-w-[350px] font-semibold">Question</TableHead>
                      {modules.map((_, index) => (
                        <TableHead key={index} className="text-center min-w-[120px] font-semibold">
                          Module {index + 1}
                        </TableHead>
                      ))}
                      <TableHead className="min-w-[150px] font-semibold">Relevant Modules</TableHead>
                      <TableHead className="min-w-[200px] font-semibold">Key Highlights</TableHead>
                      <TableHead className="min-w-[150px] font-semibold">Feedback</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {results.map((result, questionIndex) => (
                      <TableRow key={questionIndex} className="hover:bg-gray-50">
                        <TableCell className="font-medium">
                          <div className="max-w-[350px] overflow-hidden">
                            <p className="text-sm leading-relaxed">{result.question}</p>
                          </div>
                        </TableCell>
                        
                        {result.module_results.map((moduleResult, moduleIndex) => (
                          <TableCell key={moduleIndex} className="text-center">
                            <div className="space-y-2">
                              <div className="text-sm font-bold">
                                {(moduleResult.score * 100).toFixed(1)}%
                              </div>
                              <Badge 
                                variant={moduleResult.is_relevant ? "default" : "secondary"}
                                className={`text-xs ${moduleResult.is_relevant ? "bg-green-100 text-green-800 border-green-200" : "bg-gray-100 text-gray-600 border-gray-200"}`}
                              >
                                {moduleResult.is_relevant ? "✓ Relevant" : "✗ Not Relevant"}
                              </Badge>
                              <Progress 
                                value={moduleResult.score * 100} 
                                className="h-2 w-full"
                              />
                            </div>
                          </TableCell>
                        ))}
                        
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {result.relevant_modules.length > 0 ? (
                              result.relevant_modules.map((module, index) => (
                                <Badge key={index} variant="outline" className="text-xs bg-green-50 text-green-700 border-green-200">
                                  {module}
                                </Badge>
                              ))
                            ) : (
                              <Badge variant="secondary" className="text-xs">
                                No relevant modules
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        
                        <TableCell>
                          <div className="max-w-[200px] overflow-hidden space-y-1">
                            {result.module_results
                              .filter(mr => mr.is_relevant)
                              .map((mr, index) => (
                                <div key={index} className="text-xs">
                                  <span className="font-medium text-gray-600">
                                    M{mr.module_index + 1}:
                                  </span>
                                  <div className="flex flex-wrap gap-1 mt-1">
                                    {mr.highlights.slice(0, 3).map((highlight, i) => (
                                      <Badge key={i} variant="outline" className="text-xs">
                                        {highlight}
                                      </Badge>
                                    ))}
                                  </div>
                                </div>
                              ))}
                          </div>
                        </TableCell>
                        
                        <TableCell>
                          <div className="grid grid-cols-2 gap-1">
                            {result.module_results.map((moduleResult, moduleIndex) => (
                              <div key={moduleIndex} className="flex gap-1">
                                <Button
                                  size="sm"
                                  variant={moduleResult.feedback === 'relevant' ? "default" : "outline"}
                                  onClick={() => updateModuleFeedback(questionIndex, moduleIndex, 'relevant')}
                                  className="text-xs px-2 py-1 h-7"
                                  title={`Mark Module ${moduleIndex + 1} as relevant`}
                                >
                                  👍
                                </Button>
                                <Button
                                  size="sm"
                                  variant={moduleResult.feedback === 'not-relevant' ? "default" : "outline"}
                                  onClick={() => updateModuleFeedback(questionIndex, moduleIndex, 'not-relevant')}
                                  className="text-xs px-2 py-1 h-7"
                                  title={`Mark Module ${moduleIndex + 1} as not relevant`}
                                >
                                  👎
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
              <CardHeader className="bg-gradient-to-r from-amber-50 to-orange-50">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <History className="h-6 w-6 text-amber-600" />
                    <div>
                      <CardTitle className="text-xl text-amber-900">
                        Analysis History
                      </CardTitle>
                      <CardDescription className="text-amber-700">
                        Previous analysis sessions
                      </CardDescription>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => setShowHistory(false)}
                  >
                    Close
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-6 overflow-y-auto">
                <div className="space-y-4">
                  {analysisHistory.length > 0 ? (
                    analysisHistory.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer transition-colors"
                        onClick={() => loadHistoryItem(item)}
                      >
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <Badge variant="outline" className="text-xs">
                              {item.questions.length} questions
                            </Badge>
                            <Badge variant="outline" className="text-xs">
                              {item.modules.length} modules
                            </Badge>
                            <Badge variant="outline" className="text-xs">
                              {(item.threshold * 100).toFixed(0)}% threshold
                            </Badge>
                          </div>
                          <p className="text-sm text-gray-600">
                            {new Date(item.created_at).toLocaleString()}
                          </p>
                        </div>
                        <Button variant="ghost" size="sm">
                          Load
                        </Button>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-12 text-gray-500">
                      <History className="mx-auto h-16 w-16 mb-4 opacity-50" />
                      <p>No previous analyses found</p>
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