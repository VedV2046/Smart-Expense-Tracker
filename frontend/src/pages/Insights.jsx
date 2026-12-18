import { useState, useEffect } from 'react';
import axios from 'axios';
import { Brain, AlertCircle, TrendingUp, Sparkles } from 'lucide-react';

export default function Insights() {
  const [allTransactions, setAllTransactions] = useState([]);

  const [error, setError] = useState('');

  const [aiSummary, setAiSummary] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  useEffect(() => {
    axios.get('/api/transactions')
      .then(res => setAllTransactions(res.data))
      .catch(err => {
        console.error("Error fetching transactions:", err);
        setError('Could not load your data. Please refresh.');
      });
  }, []);

  const now = new Date();
  const currentMonthTransactions = allTransactions.filter(tx => {
    const txDate = new Date(tx.date);
    return txDate.getMonth() === now.getMonth() && txDate.getFullYear() === now.getFullYear();
  });

  const totalIncome = currentMonthTransactions
    .filter(t => Number(t.amount) > 0)
    .reduce((acc, curr) => acc + Number(curr.amount), 0);

  const totalExpenses = Math.abs(
    currentMonthTransactions
      .filter(t => Number(t.amount) < 0)
      .reduce((acc, curr) => acc + Number(curr.amount), 0)
  );

  // Predict End of Month
  const getProjectedEnd = () => {
    const today = new Date();
    const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
    const currentDay = today.getDate();
    
    // Calculate expense velocity
    const dailyExpenseRate = totalExpenses / (currentDay || 1);
    const projectedExpenses = dailyExpenseRate * daysInMonth;
    
    // Assume income is static
    const projectedSavings = totalIncome - projectedExpenses;
    return projectedSavings > 0 ? projectedSavings : 0;
  };

  const projectedSavings = getProjectedEnd();

  // Calculate category aggregates
  const categoryExpenses = {};
  currentMonthTransactions
    .filter(t => Number(t.amount) < 0)
    .forEach(tx => {
      const cat = tx.category || 'Other';
      categoryExpenses[cat] = (categoryExpenses[cat] || 0) + Math.abs(Number(tx.amount));
    });

  // Sort categories by expenditure
  const topCategories = Object.entries(categoryExpenses)
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);

  // Last month's transactions (handles January → December rollover)
  const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonthTransactions = allTransactions.filter(tx => {
    const d = new Date(tx.date);
    return d.getMonth() === lastMonthDate.getMonth() &&
          d.getFullYear() === lastMonthDate.getFullYear();
  });

  const lastMonthName = lastMonthDate.toLocaleString('default', { month: 'long' });

  const sumExpenses = (list) => {
    const byCat = {};
    list.filter(t => Number(t.amount) < 0).forEach(tx => {
      const cat = tx.category || 'Other';
      byCat[cat] = (byCat[cat] || 0) + Math.abs(Number(tx.amount));
    });
    return byCat;
  };

  const lastMonthByCat = sumExpenses(lastMonthTransactions);
  const lastMonthTotal = Object.values(lastMonthByCat).reduce((a, b) => a + b, 0);

  const allCats = [...new Set([...Object.keys(categoryExpenses), ...Object.keys(lastMonthByCat)])];

  const comparison = allCats
    .map(category => {
      const current = categoryExpenses[category] || 0;
      const previous = lastMonthByCat[category] || 0;
      const change = previous > 0 ? Math.round(((current - previous) / previous) * 100) : null;
      return { category, current, previous, change };
    })
    .sort((a, b) => b.current - a.current);

  const totalChange = lastMonthTotal > 0 ? Math.round(((totalExpenses - lastMonthTotal) / lastMonthTotal) * 100): null;

  // Dynamic smart analysis list
  const getSmartAnalysis = () => {
    const insights = [];

    // Food insight
    const foodSpent = categoryExpenses['Food'] || 0;
    if (totalExpenses > 0 && foodSpent / totalExpenses > 0.35) {
      insights.push({
        type: 'warning',
        title: 'High Food Expenditure',
        message: `Dining and food accounts for ${Math.round((foodSpent / totalExpenses) * 100)}% of your total outlays. Try budgeting meal preps or shopping sales.`,
        icon: <AlertCircle className="text-error" />
      });
    }

    // Expenditure vs Income Ratio Analysis
    const expenditureRate = totalIncome > 0 ? (totalExpenses / totalIncome) * 100 : 0;
    if (totalIncome === 0) {
      if (totalExpenses > 0) {
        insights.push({
          type: 'warning',
          title: 'No Income Recorded',
          message: 'You have logged expenses but no income. Add income transactions to see your expenditure-to-income analysis.',
          icon: <AlertCircle className="text-error" />
        });
      }
    } else if (expenditureRate <= 50) {
      insights.push({
        type: 'positive',
        title: 'Excellent Budget Control',
        message: `Your total expenditure is only ${Math.round(expenditureRate)}% of your income. You are saving more than half of what you earn!`,
        icon: <TrendingUp className="text-tertiary" />
      });
    } else if (expenditureRate <= 70) {
      insights.push({
        type: 'positive',
        title: 'Healthy Spending Ratio',
        message: `Your total expenditure is at a reasonable ${Math.round(expenditureRate)}% of your income. This is a very sustainable spending level that allows for regular savings.`,
        icon: <Sparkles className="text-tertiary" />
      });
    } else if (expenditureRate <= 90) {
      insights.push({
        type: 'info',
        title: 'High Expenditure Level',
        message: `Your total expenditure consumes ${Math.round(expenditureRate)}% of your income. While still below your earnings, this leaves a smaller margin for savings. Consider cutting back on discretionary spending.`,
        icon: <AlertCircle className="text-secondary" />
      });
    } else {
      insights.push({
        type: 'warning',
        title: 'Critical Spending Alert',
        message: `Your total expenditure is extremely high at ${Math.round(expenditureRate)}% of your income. This leaves less than a 10% savings buffer and could lead to financial strain. Review your largest expense categories immediately.`,
        icon: <AlertCircle className="text-error" />
      });
    }

    // Subscriptions count insight
    const subscriptionsCount = currentMonthTransactions.filter(t => t.category === 'Entertainment').length;
    if (subscriptionsCount >= 3) {
      insights.push({
        type: 'info',
        title: 'Review Entertainment Bills',
        message: `You recorded ${subscriptionsCount} transactions under 'Entertainment'. Audit active subscription duplicates to free up monthly cash flow.`,
        icon: <AlertCircle className="text-secondary" />
      });
    }

    if (insights.length === 0) {
      insights.push({
        type: 'info',
        title: 'Awaiting Financial Activity',
        message: 'No unusual spending patterns identified yet. Keep logging expenses to unlock deeper smart analysis.',
        icon: <Sparkles className="text-secondary" />
      });
    }

    return insights;
  };

  const generateSummary = async () => {
    setAiLoading(true);
    setAiError('');
    try {
      const res = await axios.post('/api/insights/summary');
      setAiSummary(res.data.summary);
    } catch (err) {
      console.error('AI summary error:', err);
      setAiError('Could not generate the summary. Please try again in a moment.');
    } finally {
      setAiLoading(false);
    }
  };

  const smartAnalysisList = getSmartAnalysis();

  return (
    <div className="space-y-6">
      {/* Header */}
      {error && (<p className="text-error text-sm">{error}</p>)}
      <div>
        <h1 className="text-3xl font-heading font-bold text-primary">Financial Insights</h1>
        <p className="text-on-surface-variant mt-1">Smart analysis of your spending habits.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Main Insights Panel */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-surface p-6 rounded-2xl shadow-level-1 border border-outline-variant/30">
            <h2 className="text-xl font-heading font-semibold text-primary mb-1">
              This Month vs {lastMonthName}
            </h2>

            {lastMonthTotal === 0 ? (
              <p className="text-sm text-on-surface-variant py-4">
                No expenses recorded last month yet, so there's nothing to compare.
              </p>
            ) : (
              <>
                <p className="text-sm text-on-surface-variant mb-5">
                  Total spent: ₹{totalExpenses.toLocaleString()} vs ₹{lastMonthTotal.toLocaleString()}
                  {totalChange !== null && (
                    <span className={`ml-2 font-semibold ${totalChange > 0 ? 'text-error' : 'text-tertiary'}`}>
                      {totalChange > 0 ? '▲' : '▼'} {Math.abs(totalChange)}%
                    </span>
                  )}
                </p>

                <div className="space-y-3">
                  {comparison.map(({ category, current, previous, change }) => (
                    <div key={category} className="flex items-center justify-between p-3 border border-outline-variant/30 rounded-xl">
                      <div>
                        <p className="font-semibold text-primary">{category}</p>
                        <p className="text-xs text-on-surface-variant">
                          ₹{current.toLocaleString()} vs ₹{previous.toLocaleString()}
                        </p>
                      </div>
                      <span className={`text-sm font-semibold ${
                        change === null ? 'text-on-surface-variant' :
                        change > 0 ? 'text-error' : 'text-tertiary'
                      }`}>
                        {change === null ? 'New' : `${change > 0 ? '▲' : '▼'} ${Math.abs(change)}%`}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="bg-surface p-6 rounded-2xl shadow-level-1 border border-outline-variant/30">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-heading font-semibold text-primary flex items-center gap-2">
                <Sparkles className="text-secondary" />
                <span>AI Summary</span>
              </h2>
              <button
                onClick={generateSummary}
                disabled={aiLoading}
                className="px-4 py-2 rounded-lg bg-secondary text-white text-sm font-medium disabled:opacity-60"
              >
                {aiLoading ? 'Generating...' : aiSummary ? 'Regenerate' : 'Generate'}
              </button>
            </div>

            {aiError && <p className="text-error text-sm">{aiError}</p>}

            {aiSummary && (
              <p className="text-sm text-on-surface-variant leading-relaxed whitespace-pre-line">
                {aiSummary}
              </p>
            )}

            {!aiSummary && !aiLoading && !aiError && (
              <p className="text-sm text-on-surface-variant">
                Get a plain-English summary of this month compared to last month.
              </p>
            )}

            {aiSummary && (
              <p className="text-xs text-on-surface-variant mt-4">AI-generated, may be inaccurate.</p>
            )}
          </div>
          <div className="bg-surface p-6 rounded-2xl shadow-level-1 border border-outline-variant/30 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-8 opacity-5">
              <Brain size={120} />
            </div>
            
            <h2 className="text-xl font-heading font-semibold text-primary mb-6 flex items-center gap-2">
              <Brain className="text-secondary" />
              <span>Smart Analysis</span>
            </h2>
            
            <div className="space-y-4 relative z-10">
              {smartAnalysisList.map((item, index) => (
                <InsightItem 
                  key={index}
                  type={item.type}
                  title={item.title}
                  message={item.message}
                  icon={item.icon}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Sidebar Insights */}
        <div className="space-y-6">
          {/* Expenditure to Income Ratio Card */}
          <div className="bg-surface p-6 rounded-2xl shadow-level-1 border border-outline-variant/30">
            <h3 className="font-heading font-semibold text-primary mb-2">Expenditure to Income</h3>
            <div className="flex items-baseline gap-2 mb-4">
              <span className="text-3xl font-bold font-heading text-primary">
                {totalIncome > 0 ? `${Math.round((totalExpenses / totalIncome) * 100)}%` : '0%'}
              </span>
              <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                totalIncome === 0 ? 'bg-surface-dim text-on-surface-variant' :
                (totalExpenses / totalIncome) <= 0.50 ? 'bg-tertiary/20 text-tertiary' :
                (totalExpenses / totalIncome) <= 0.70 ? 'bg-tertiary/20 text-tertiary' :
                (totalExpenses / totalIncome) <= 0.90 ? 'bg-secondary/20 text-secondary' :
                'bg-error/20 text-error'
              }`}>
                {totalIncome === 0 ? 'No Income' :
                 (totalExpenses / totalIncome) <= 0.50 ? 'Excellent' :
                 (totalExpenses / totalIncome) <= 0.70 ? 'Healthy' :
                 (totalExpenses / totalIncome) <= 0.90 ? 'High' :
                 'Critical'}
              </span>
            </div>
            
            <div className="w-full bg-surface-dim rounded-full h-2.5 mb-4">
              <div 
                className={`h-2.5 rounded-full transition-all duration-500 ${
                  totalIncome === 0 ? 'bg-slate-400' :
                  (totalExpenses / totalIncome) <= 0.70 ? 'bg-tertiary' :
                  (totalExpenses / totalIncome) <= 0.90 ? 'bg-secondary' :
                  'bg-error'
                }`}
                style={{ width: `${Math.min(100, totalIncome > 0 ? (totalExpenses / totalIncome) * 100 : 0)}%` }}
              ></div>
            </div>
            
            <div className="flex justify-between text-xs text-on-surface-variant font-medium">
              <span>Spent: ₹{totalExpenses.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
              <span>Income: ₹{totalIncome.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
            </div>
          </div>

          <div className="bg-surface p-6 rounded-2xl shadow-level-1 border border-outline-variant/30 bg-gradient-to-br from-primary to-[#1e293b] text-white">
            <h3 className="font-heading font-semibold mb-2">Predicted End of Month</h3>
            <div className="text-3xl font-bold font-heading mb-4">₹{projectedSavings.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
            <p className="text-sm text-gray-300">Based on your current spending velocity, you are projected to end the month with ₹{projectedSavings.toLocaleString(undefined, { maximumFractionDigits: 0 })} in savings.</p>
          </div>

          <div className="bg-surface p-6 rounded-2xl shadow-level-1 border border-outline-variant/30">
            <h3 className="font-heading font-semibold text-primary mb-4">Top Spending Categories</h3>
            <ul className="space-y-4">
              {topCategories.slice(0, 5).map(({ category, amount }) => (
                <li key={category} className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-secondary"></div>
                    <span className="text-sm font-medium">{category}</span>
                  </div>
                  <span className="text-sm font-bold text-primary">₹{amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                </li>
              ))}
              {topCategories.length === 0 && (
                <p className="text-xs text-on-surface-variant text-center py-4">No categories spent on yet.</p>
              )}
            </ul>
          </div>
        </div>

      </div>
    </div>
  );
}

function InsightItem({ type, title, message, icon }) {
  const bgColors = {
    warning: 'bg-error/10 border-error/20',
    positive: 'bg-tertiary/10 border-tertiary/20',
    info: 'bg-secondary/10 border-secondary/20'
  };

  return (
    <div className={`p-4 rounded-xl border flex gap-4 ${bgColors[type]}`}>
      <div className="mt-1">{icon}</div>
      <div>
        <h4 className="font-semibold text-primary mb-1">{title}</h4>
        <p className="text-sm text-on-surface-variant leading-relaxed">{message}</p>
      </div>
    </div>
  );
}
