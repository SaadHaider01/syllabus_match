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
import { Upload, FileText, Download, Brain, History, Save } from 'lucide-react';
import { analyzeQuestions, uploadPDF, getModules } from '@/lib/api';
import { saveAnalysisResult, getAnalysisHistory, saveFeedback } from '@/lib/supabase';

const SyllabusAnalyzer = () => {
  const [syllabusText, setSyllabusText] = useState('');
  const [modules, setModules] = useState([]);
  const [questions, setQuestions] = useState('');
  const [threshold, setThreshold] = useState([0.75]);
  const [results, setResults] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [uploadType, setUploadType] = useState('text');
  const [analysisHistory, setAnalysisHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const { toast } = useToast();

  const handleFileUpload = useCallback(async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsLoading(true);
    try {
      if (file.type === 'application/pdf') {
        const result = await uploadPDF(file);
        setSyllabusText(result.text);
        setUploadType('pdf');
        toast({
          title: "PDF Uploaded",
          description: "PDF content extracted successfully.",
        });
      } else {
        const text = await file.text();
        setSyllabusText(text);
        setUploadType('text');
        toast({
          title: "File Uploaded",
          description: "Text file content loaded successfully.",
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

  const extractModules = useCallback(async () => {
    if (!syllabusText.trim()) return;

    setIsLoading(true);
    try {
      const result = await getModules(syllabusText);
      setModules(result.modules);
      toast({
        title: "Modules Extracted",
        description: `Found ${result.modules.length} modules in the syllabus.`,
      });
    } catch (error) {
      toast({
        title: "Extraction Error",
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
        description: "Please provide both syllabus and questions.",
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
        title: "Analysis Complete",
        description: `Analyzed ${questionList.length} questions across ${result.modules.length} modules.`,
      });
    } catch (error) {
      toast({
        title: "Analysis Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [syllabusText, questions, threshold, toast]);

  const updateModuleFeedback = useCallback(async (questionIndex, moduleIndex, feedback) => {
    const updatedResults = [...results];
    updatedResults[questionIndex].module_results[moduleIndex].feedback = feedback;
    setResults(updatedResults);

    // Save feedback to Supabase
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
      'Highlights'
    ].join(',');
    
    const blob = new Blob([header + '\n' + csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `question-analysis-results-${new Date().toISOString().split('T')[0]}.csv`;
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
        title: "Error",
        description: "Failed to load analysis history.",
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
      title: "History Loaded",
      description: "Previous analysis loaded successfully.",
    });
  }, [toast]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-secondary/5 p-4">
      <div className="max-w-7xl mx-auto space-y-6">
        <Card className="shadow-lg border-primary/20">
          <CardHeader className="bg-gradient-to-r from-primary/10 to-secondary/10">
            <div className="flex items-center justify-center gap-3 mb-4">
              <Brain className="h-8 w-8 text-primary" />
              <CardTitle className="text-3xl font-bold text-primary">
                AI Syllabus Question Relevancy Analyzer
              </CardTitle>
            </div>
            <CardDescription className="text-lg text-muted-foreground text-center">
              Advanced semantic analysis with AI-powered module detection and PDF support
            </CardDescription>
          </CardHeader>
        </Card>

        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="shadow-md border-primary/10">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-xl text-primary">Syllabus Content</CardTitle>
                  <CardDescription>
                    Upload PDF or paste text content for analysis
                  </CardDescription>
                </div>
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
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="border-2 border-dashed border-primary/20 rounded-lg p-6 text-center">
                <Upload className="mx-auto h-12 w-12 text-primary/40 mb-4" />
                <Input
                  type="file"
                  accept=".pdf,.txt"
                  onChange={handleFileUpload}
                  className="mb-2"
                  disabled={isLoading}
                />
                <p className="text-sm text-muted-foreground">
                  Upload PDF or text file, or paste content below
                </p>
              </div>
              
              <Textarea
                placeholder="Or paste your syllabus content here..."
                value={syllabusText}
                onChange={(e) => setSyllabusText(e.target.value)}
                className="min-h-[150px] resize-none border-primary/20 focus:border-primary/40"
                disabled={isLoading}
              />
              
              {syllabusText && (
                <Button
                  onClick={extractModules}
                  disabled={isLoading}
                  className="w-full"
                  variant="outline"
                >
                  {isLoading ? 'Extracting...' : 'Extract Modules'}
                </Button>
              )}
              
              {modules.length > 0 && (
                <div className="text-sm text-muted-foreground">
                  <FileText className="inline w-4 h-4 mr-1" />
                  Detected {modules.length} modules in syllabus
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="shadow-md border-secondary/10">
            <CardHeader>
              <CardTitle className="text-xl text-secondary">Questions to Analyze</CardTitle>
              <CardDescription>
                Enter questions (one per line) for relevancy analysis
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea
                placeholder="Question 1: What are the main principles of...&#10;Question 2: Explain the process of...&#10;Question 3: How does X relate to Y..."
                value={questions}
                onChange={(e) => setQuestions(e.target.value)}
                className="min-h-[200px] resize-none border-secondary/20 focus:border-secondary/40"
                disabled={isLoading}
              />
            </CardContent>
          </Card>
        </div>

        <Card className="shadow-md border-accent/10">
          <CardHeader>
            <CardTitle className="text-xl text-accent">Analysis Settings</CardTitle>
            <CardDescription>
              Configure the relevancy threshold
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">
                Relevancy Threshold: {threshold[0].toFixed(2)}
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
            </div>
            
            <div className="flex gap-4">
              <Button 
                onClick={analyzeQuestionsHandler} 
                disabled={isLoading || !syllabusText.trim() || !questions.trim()}
                className="bg-primary hover:bg-primary/90"
              >
                {isLoading ? 'Analyzing...' : 'Analyze Questions'}
              </Button>
              
              {results.length > 0 && (
                <Button 
                  onClick={exportResults}
                  variant="outline"
                  className="ml-auto"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Export CSV
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {showHistory && (
          <Card className="shadow-lg border-warning/20">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-xl text-warning">Analysis History</CardTitle>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowHistory(false)}
                >
                  Close
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {analysisHistory.map((item, index) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 cursor-pointer"
                    onClick={() => loadHistoryItem(item)}
                  >
                    <div>
                      <p className="font-medium">
                        {item.questions.length} questions analyzed
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {new Date(item.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <Badge variant="outline">
                      {item.modules.length} modules
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {results.length > 0 && (
          <Card className="shadow-lg border-success/20">
            <CardHeader className="bg-gradient-to-r from-success/10 to-primary/5">
              <CardTitle className="text-xl text-success">Analysis Results</CardTitle>
              <CardDescription>
                Comprehensive question relevancy analysis with AI-powered insights
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-[300px]">Question</TableHead>
                      {modules.map((module, index) => (
                        <TableHead key={index} className="text-center min-w-[120px]">
                          Module {index + 1}
                        </TableHead>
                      ))}
                      <TableHead className="min-w-[150px]">Relevant Modules</TableHead>
                      <TableHead className="min-w-[200px]">Key Highlights</TableHead>
                      <TableHead className="min-w-[150px]">Feedback</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {results.map((result, questionIndex) => (
                      <TableRow key={questionIndex}>
                        <TableCell className="font-medium">
                          <div className="max-w-[300px] overflow-hidden">
                            {result.question}
                          </div>
                        </TableCell>
                        
                        {result.module_results.map((moduleResult, moduleIndex) => (
                          <TableCell key={moduleIndex} className="text-center">
                            <div className="space-y-1">
                              <div className="text-sm font-medium">
                                {moduleResult.score.toFixed(3)}
                              </div>
                              <Badge 
                                variant={moduleResult.is_relevant ? "default" : "secondary"}
                                className={`text-xs ${moduleResult.is_relevant ? "bg-success" : ""}`}
                              >
                                {moduleResult.is_relevant ? "✓" : "✗"}
                              </Badge>
                              <Progress 
                                value={moduleResult.score * 100} 
                                className="h-1 w-full"
                              />
                            </div>
                          </TableCell>
                        ))}
                        
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {result.relevant_modules.map((module, index) => (
                              <Badge key={index} variant="outline" className="text-xs">
                                {module}
                              </Badge>
                            ))}
                          </div>
                        </TableCell>
                        
                        <TableCell>
                          <div className="max-w-[200px] overflow-hidden">
                            {result.module_results
                              .filter(mr => mr.is_relevant)
                              .map((mr, index) => (
                                <div key={index} className="mb-1">
                                  <span className="text-xs text-muted-foreground">
                                    M{mr.module_index + 1}:
                                  </span>
                                  <div className="flex flex-wrap gap-1">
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
                                  className="text-xs px-1 py-0 h-6"
                                  title={`Mark Module ${moduleIndex + 1} as relevant`}
                                >
                                  👍
                                </Button>
                                <Button
                                  size="sm"
                                  variant={moduleResult.feedback === 'not-relevant' ? "default" : "outline"}
                                  onClick={() => updateModuleFeedback(questionIndex, moduleIndex, 'not-relevant')}
                                  className="text-xs px-1 py-0 h-6"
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
      </div>
    </div>
  );
};

export default SyllabusAnalyzer;