import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { pipeline } from '@huggingface/transformers';
import pdfParse from 'pdf-parse';
import { Upload, FileText, Download, Brain } from 'lucide-react';

interface ModuleResult {
  moduleIndex: number;
  moduleName: string;
  score: number;
  isRelevant: boolean;
  highlights: string[];
  feedback?: 'relevant' | 'not-relevant';
}

interface QuestionAnalysis {
  question: string;
  moduleResults: ModuleResult[];
  relevantModules: string[];
}

const SyllabusAnalyzer = () => {
  const [syllabusText, setSyllabusText] = useState('');
  const [modules, setModules] = useState<string[]>([]);
  const [questions, setQuestions] = useState('');
  const [threshold, setThreshold] = useState([0.75]);
  const [results, setResults] = useState<QuestionAnalysis[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isModelLoaded, setIsModelLoaded] = useState(false);
  const [model, setModel] = useState<any>(null);
  const [uploadType, setUploadType] = useState<'text' | 'pdf'>('text');
  const { toast } = useToast();

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.type === 'application/pdf') {
      try {
        const arrayBuffer = await file.arrayBuffer();
        const pdfData = await pdfParse(Buffer.from(arrayBuffer));
        setSyllabusText(pdfData.text);
        setUploadType('pdf');
        toast({
          title: "PDF Uploaded",
          description: "PDF content extracted successfully.",
        });
      } catch (error) {
        toast({
          title: "Error",
          description: "Failed to extract text from PDF.",
          variant: "destructive",
        });
      }
    } else {
      const text = await file.text();
      setSyllabusText(text);
      setUploadType('text');
    }
  };

  const detectModules = (text: string): string[] => {
    // Split by common module patterns
    const modulePatterns = [
      /(?:^|\n)\s*(?:module|chapter|unit|section|part)\s*[0-9]+[:\s]/gmi,
      /(?:^|\n)\s*[0-9]+\.\s*[A-Z][^.\n]{10,}/gm,
      /(?:^|\n)\s*[A-Z][^.\n]{20,}\s*(?:\n|$)/gm
    ];
    
    let modules: string[] = [];
    
    // Try each pattern to find module boundaries
    for (const pattern of modulePatterns) {
      const matches = text.split(pattern);
      if (matches.length > 1) {
        modules = matches.filter(m => m.trim().length > 50);
        break;
      }
    }
    
    // Fallback: split by paragraphs if no clear modules found
    if (modules.length === 0) {
      const paragraphs = text.split(/\n\s*\n/).filter(p => p.trim().length > 100);
      modules = paragraphs.slice(0, 5); // Limit to 5 modules max
    }
    
    return modules;
  };

  const initializeModel = async () => {
    try {
      setIsLoading(true);
      const sentenceTransformer = await pipeline(
        'feature-extraction',
        'sentence-transformers/all-MiniLM-L6-v2',
        { device: 'webgpu' }
      );
      setModel(sentenceTransformer);
      setIsModelLoaded(true);
      toast({
        title: "Model Loaded",
        description: "AI model is ready for analysis.",
      });
    } catch (error) {
      console.error('Error loading model:', error);
      toast({
        title: "Error",
        description: "Failed to load AI model. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const preprocessText = (text: string): string => {
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  };

  const computeSimilarity = (embedding1: any, embedding2: any): number => {
    const vec1 = embedding1.flat();
    const vec2 = embedding2.flat();
    
    let dotProduct = 0;
    let norm1 = 0;
    let norm2 = 0;
    
    for (let i = 0; i < vec1.length; i++) {
      dotProduct += vec1[i] * vec2[i];
      norm1 += vec1[i] * vec1[i];
      norm2 += vec2[i] * vec2[i];
    }
    
    return dotProduct / (Math.sqrt(norm1) * Math.sqrt(norm2));
  };

  const findHighlights = (syllabusText: string, questionText: string): string[] => {
    const syllabusWords = preprocessText(syllabusText).split(' ').filter(w => w.length > 3);
    const questionWords = preprocessText(questionText).split(' ').filter(w => w.length > 3);
    
    const highlights: string[] = [];
    
    questionWords.forEach(qWord => {
      syllabusWords.forEach(sWord => {
        if (sWord.includes(qWord) || qWord.includes(sWord)) {
          if (!highlights.includes(sWord) && highlights.length < 5) {
            highlights.push(sWord);
          }
        }
      });
    });
    
    return highlights;
  };

  const analyzeQuestions = async () => {
    if (!syllabusText.trim() || !questions.trim()) {
      toast({
        title: "Missing Input",
        description: "Please provide both syllabus and questions.",
        variant: "destructive",
      });
      return;
    }

    if (!model) {
      await initializeModel();
      return;
    }

    try {
      setIsLoading(true);
      
      // Detect modules in syllabus
      const detectedModules = detectModules(syllabusText);
      setModules(detectedModules);
      
      const questionList = questions.split('\n').filter(q => q.trim());
      
      // Generate embeddings for all modules
      const moduleEmbeddings = await Promise.all(
        detectedModules.map(module => model(preprocessText(module)))
      );
      
      const analysisResults: QuestionAnalysis[] = [];
      
      for (let i = 0; i < questionList.length; i++) {
        const question = questionList[i].trim();
        const processedQuestion = preprocessText(question);
        const questionEmbedding = await model(processedQuestion);
        
        // Analyze against each module
        const moduleResults: ModuleResult[] = [];
        const relevantModules: string[] = [];
        
        for (let j = 0; j < detectedModules.length; j++) {
          const similarity = computeSimilarity(questionEmbedding.data, moduleEmbeddings[j].data);
          const highlights = findHighlights(detectedModules[j], question);
          const isRelevant = similarity >= threshold[0];
          
          if (isRelevant) {
            relevantModules.push(`Module ${j + 1}`);
          }
          
          moduleResults.push({
            moduleIndex: j,
            moduleName: `Module ${j + 1}`,
            score: similarity,
            isRelevant,
            highlights,
          });
        }
        
        analysisResults.push({
          question,
          moduleResults,
          relevantModules,
        });
      }
      
      setResults(analysisResults);
      toast({
        title: "Analysis Complete",
        description: `Analyzed ${questionList.length} questions across ${detectedModules.length} modules.`,
      });
    } catch (error) {
      console.error('Error analyzing questions:', error);
      toast({
        title: "Analysis Error",
        description: "Failed to analyze questions. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const updateModuleFeedback = (questionIndex: number, moduleIndex: number, feedback: 'relevant' | 'not-relevant') => {
    setResults(prevResults => 
      prevResults.map((result, index) => 
        index === questionIndex 
          ? {
              ...result,
              moduleResults: result.moduleResults.map((moduleResult, mIndex) =>
                mIndex === moduleIndex ? { ...moduleResult, feedback } : moduleResult
              )
            }
          : result
      )
    );
  };

  const exportResults = () => {
    const csvContent = results.map(result => {
      const moduleScores = result.moduleResults.map(mr => mr.score.toFixed(3)).join(',');
      return [
        `"${result.question}"`,
        moduleScores,
        `"${result.relevantModules.join(', ')}"`,
        `"${result.moduleResults.filter(mr => mr.isRelevant).map(mr => mr.highlights.join('; ')).join(' | ')}"`,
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
    a.download = 'question-analysis-results.csv';
    a.click();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-background to-secondary/5 p-4">
      <div className="max-w-7xl mx-auto space-y-6">
        <Card className="shadow-lg border-primary/20">
          <CardHeader className="bg-gradient-to-r from-primary/10 to-secondary/10">
            <div className="flex items-center justify-center gap-3 mb-4">
              <Brain className="h-8 w-8 text-primary" />
              <CardTitle className="text-3xl font-bold text-primary">
                Multi-Module Question Relevancy Analyzer
              </CardTitle>
            </div>
            <CardDescription className="text-lg text-muted-foreground">
              AI-powered syllabus alignment assessment with PDF support and module-wise analysis
            </CardDescription>
          </CardHeader>
        </Card>

        <div className="grid lg:grid-cols-2 gap-6">
          <Card className="shadow-md border-primary/10">
            <CardHeader>
              <CardTitle className="text-xl text-primary">Syllabus Content</CardTitle>
              <CardDescription>
                Upload PDF or paste text content for multi-module analysis
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="border-2 border-dashed border-primary/20 rounded-lg p-6 text-center">
                <Upload className="mx-auto h-12 w-12 text-primary/40 mb-4" />
                <Input
                  type="file"
                  accept=".pdf,.txt"
                  onChange={handleFileUpload}
                  className="mb-2"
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
              />
              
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
                Enter questions (one per line) for module-wise relevancy analysis
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea
                placeholder="Question 1: What are the main principles of...&#10;Question 2: Explain the process of...&#10;Question 3: How does X relate to Y..."
                value={questions}
                onChange={(e) => setQuestions(e.target.value)}
                className="min-h-[200px] resize-none border-secondary/20 focus:border-secondary/40"
              />
            </CardContent>
          </Card>
        </div>

        <Card className="shadow-md border-accent/10">
          <CardHeader>
            <CardTitle className="text-xl text-accent">Analysis Settings</CardTitle>
            <CardDescription>
              Configure the relevancy threshold and model settings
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
              />
            </div>
            
            <div className="flex gap-4">
              {!isModelLoaded ? (
                <Button 
                  onClick={initializeModel} 
                  disabled={isLoading}
                  className="bg-accent hover:bg-accent/90"
                >
                  {isLoading ? 'Loading Model...' : 'Load AI Model'}
                </Button>
              ) : (
                <Badge variant="secondary" className="text-accent border-accent/20">
                  ✓ Model Ready
                </Badge>
              )}
              
              <Button 
                onClick={analyzeQuestions} 
                disabled={!isModelLoaded || isLoading}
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

        {results.length > 0 && (
          <Card className="shadow-lg border-success/20">
            <CardHeader className="bg-gradient-to-r from-success/10 to-primary/5">
              <CardTitle className="text-xl text-success">Multi-Module Analysis Results</CardTitle>
              <CardDescription>
                Comprehensive module-wise question relevancy analysis with explainable highlights
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-[300px]">Question</TableHead>
                      {modules.map((_, index) => (
                        <TableHead key={index} className="text-center min-w-[120px]">
                          Module {index + 1}
                        </TableHead>
                      ))}
                      <TableHead className="min-w-[150px]">Relevant Modules</TableHead>
                      <TableHead className="min-w-[200px]">Highlights</TableHead>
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
                        
                        {result.moduleResults.map((moduleResult, moduleIndex) => (
                          <TableCell key={moduleIndex} className="text-center">
                            <div className="space-y-1">
                              <div className="text-sm font-medium">
                                {moduleResult.score.toFixed(3)}
                              </div>
                              <Badge 
                                variant={moduleResult.isRelevant ? "default" : "secondary"}
                                className={`text-xs ${moduleResult.isRelevant ? "bg-success" : ""}`}
                              >
                                {moduleResult.isRelevant ? "✓" : "✗"}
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
                            {result.relevantModules.map((module, index) => (
                              <Badge key={index} variant="outline" className="text-xs">
                                {module}
                              </Badge>
                            ))}
                          </div>
                        </TableCell>
                        
                        <TableCell>
                          <div className="max-w-[200px] overflow-hidden">
                            {result.moduleResults
                              .filter(mr => mr.isRelevant)
                              .map((mr, index) => (
                                <div key={index} className="mb-1">
                                  <span className="text-xs text-muted-foreground">
                                    M{mr.moduleIndex + 1}:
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
                            {result.moduleResults.map((moduleResult, moduleIndex) => (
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