import { useState } from 'react';
import { Bot, Send, BarChart3, AlertTriangle, TrendingUp, DollarSign, Users } from 'lucide-react';
import { useRpcMutation } from '../../../hooks/use-rpc';

const ANALYSIS_TYPES = [
  { type: 'anomaly_detection', icon: AlertTriangle, label: 'Anomaly Detection', description: 'Find unusual patterns in orders and fees' },
  { type: 'financial_summary', icon: BarChart3, label: 'Financial Summary', description: 'Comprehensive revenue and expense analysis' },
  { type: 'trend_analysis', icon: TrendingUp, label: 'Trend Analysis', description: 'Identify growth patterns over time' },
  { type: 'fee_optimization', icon: DollarSign, label: 'Fee Optimization', description: 'Suggest fee structure improvements' },
  { type: 'driver_performance', icon: Users, label: 'Driver Performance', description: 'Evaluate and rank driver efficiency' },
];

export function AIAssistantPage() {
  const [chatMessages, setChatMessages] = useState<{ role: string; content: string }[]>([]);
  const [input, setInput] = useState('');
  const [analysisResult, setAnalysisResult] = useState<any>(null);

  const chatMutation = useRpcMutation<{ response: string }>('ai.chat');
  const analyzeMutation = useRpcMutation<any>('ai.analyze');

  const sendMessage = async () => {
    if (!input.trim()) return;
    const userMsg = input;
    setInput('');
    setChatMessages((m) => [...m, { role: 'user', content: userMsg }]);

    try {
      const result = await chatMutation.execute({ message: userMsg });
      setChatMessages((m) => [...m, { role: 'assistant', content: result.response }]);
    } catch (err) {
      setChatMessages((m) => [...m, { role: 'assistant', content: `Error: ${err instanceof Error ? err.message : 'Unknown'}` }]);
    }
  };

  const runAnalysis = async (type: string) => {
    setAnalysisResult(null);
    try {
      const result = await analyzeMutation.execute({
        type,
        fromDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
        toDate: new Date().toISOString(),
      });
      setAnalysisResult(result);
    } catch {
      // handled by mutation error state
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold flex items-center gap-2">
        <Bot className="w-6 h-6 text-brand-600" /> AI Financial Assistant
      </h1>

      {/* Analysis Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        {ANALYSIS_TYPES.map((a) => (
          <button
            key={a.type}
            onClick={() => runAnalysis(a.type)}
            disabled={analyzeMutation.loading}
            className="bg-white rounded-xl border p-4 text-left hover:border-brand-300 hover:shadow-sm transition-all disabled:opacity-50"
          >
            <a.icon className="w-5 h-5 text-brand-600 mb-2" />
            <h3 className="font-semibold text-sm">{a.label}</h3>
            <p className="text-xs text-gray-500 mt-1">{a.description}</p>
          </button>
        ))}
      </div>

      {/* Analysis Result */}
      {analyzeMutation.loading && (
        <div className="bg-white rounded-xl border p-6 text-center text-gray-500">
          Analyzing data with AI...
        </div>
      )}
      {analysisResult && (
        <div className="bg-white rounded-xl border p-6 space-y-4">
          <h3 className="font-semibold text-lg">Analysis: {analysisResult.type}</h3>
          <p className="text-gray-700">{analysisResult.summary}</p>

          {analysisResult.insights?.length > 0 && (
            <div>
              <h4 className="font-medium text-sm text-gray-600 mb-2">Insights</h4>
              <ul className="space-y-1">
                {analysisResult.insights.map((insight: string, i: number) => (
                  <li key={i} className="text-sm flex items-start gap-2">
                    <span className="text-brand-600 mt-0.5">*</span> {insight}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {analysisResult.recommendations?.length > 0 && (
            <div>
              <h4 className="font-medium text-sm text-gray-600 mb-2">Recommendations</h4>
              <ul className="space-y-1">
                {analysisResult.recommendations.map((rec: string, i: number) => (
                  <li key={i} className="text-sm flex items-start gap-2">
                    <span className="text-green-600 mt-0.5">-&gt;</span> {rec}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {analysisResult.confidence !== undefined && (
            <div className="text-xs text-gray-400">
              Confidence: {(analysisResult.confidence * 100).toFixed(0)}%
            </div>
          )}
        </div>
      )}

      {/* Chat */}
      <div className="bg-white rounded-xl border flex flex-col" style={{ height: '400px' }}>
        <div className="px-4 py-3 border-b font-semibold text-sm">Chat with AI</div>
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {chatMessages.length === 0 && (
            <div className="text-gray-400 text-sm text-center mt-8">
              Ask questions about your financial data, orders, fees, or drivers.
            </div>
          )}
          {chatMessages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${
                msg.role === 'user' ? 'bg-brand-600 text-white' : 'bg-gray-100 text-gray-800'
              }`}>
                {msg.content}
              </div>
            </div>
          ))}
        </div>
        <div className="border-t p-3 flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
            placeholder="Ask a question..."
            className="flex-1 border rounded-lg px-3 py-2 text-sm"
          />
          <button
            onClick={sendMessage}
            disabled={chatMutation.loading}
            className="bg-brand-600 text-white px-4 py-2 rounded-lg hover:bg-brand-700 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
