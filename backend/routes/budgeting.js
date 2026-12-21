const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../database/init');
const { authMiddleware } = require('../middleware/auth');
const momoApi = require('../utils/momoApi');

const router = express.Router();

// Get budget overview
router.get('/', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    let budget = store.budgets.find(b => b.user_id === req.user.id);
    if (!budget) {
      budget = {
        id: uuidv4(),
        user_id: req.user.id,
        balance: 0,
        monthly_budget: 0,
        currency: 'RWF',
        updated_at: new Date().toISOString()
      };
      store.budgets.push(budget);
      db.save();
    }

    const expenses = store.expenses.filter(e => e.user_id === req.user.id);
    const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount), 0);

    const byCategory = {};
    expenses.forEach(e => {
      byCategory[e.category] = (byCategory[e.category] || 0) + Number(e.amount);
    });

    res.json({ success: true, data: { budget, expenses, totalExpenses, byCategory } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Update balance
router.put('/balance', authMiddleware, (req, res) => {
  try {
    const { balance, monthly_budget } = req.body;
    const store = db.getStore();
    let budgetIndex = store.budgets.findIndex(b => b.user_id === req.user.id);

    if (budgetIndex === -1) {
      const newBudget = {
        id: uuidv4(),
        user_id: req.user.id,
        balance: Number(balance) || 0,
        monthly_budget: Number(monthly_budget) || 0,
        currency: 'RWF',
        updated_at: new Date().toISOString()
      };
      store.budgets.push(newBudget);
      budgetIndex = store.budgets.length - 1;
    } else {
      store.budgets[budgetIndex] = {
        ...store.budgets[budgetIndex],
        balance: balance !== undefined ? Number(balance) : store.budgets[budgetIndex].balance,
        monthly_budget: monthly_budget !== undefined ? Number(monthly_budget) : store.budgets[budgetIndex].monthly_budget,
        updated_at: new Date().toISOString()
      };
    }
    db.save();

    res.json({ success: true, data: store.budgets[budgetIndex] });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Add expense
router.post('/expenses', authMiddleware, (req, res) => {
  try {
    const { amount, category, description, date } = req.body;
    if (!amount || !category) {
      return res.status(400).json({ success: false, error: 'Amount and category are required' });
    }
    const store = db.getStore();
    const newExpense = {
      id: uuidv4(),
      user_id: req.user.id,
      amount: Number(amount),
      category,
      description: description || '',
      date: date || new Date().toISOString()
    };
    store.expenses.unshift(newExpense);
    db.save();

    res.json({ success: true, data: newExpense });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Delete expense
router.delete('/expenses/:id', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const idx = store.expenses.findIndex(e => e.id === req.params.id && e.user_id === req.user.id);
    if (idx === -1) return res.status(404).json({ success: false, error: 'Expense not found' });

    store.expenses.splice(idx, 1);
    db.save();

    res.json({ success: true, data: { message: 'Expense deleted' } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Get insights
router.get('/insights', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const budget = store.budgets.find(b => b.user_id === req.user.id);
    const expenses = store.expenses.filter(e => e.user_id === req.user.id);
    const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
    const byCategory = {};
    expenses.forEach(e => { byCategory[e.category] = (byCategory[e.category] || 0) + Number(e.amount); });

    const insights = [];
    const topCategory = Object.entries(byCategory).sort((a, b) => b[1] - a[1])[0];

    if (topCategory && totalExpenses > 0) {
      insights.push({
        id: '1', type: 'info', title: 'Top Spending Category',
        description: `Your highest expense is currently in ${topCategory[0]} at ${Number(topCategory[1]).toLocaleString()} RWF (${Math.round((topCategory[1] / totalExpenses) * 100)}% of your expenses).`
      });
    }

    if (budget && budget.monthly_budget > 0) {
      const percentage = Math.round((totalExpenses / budget.monthly_budget) * 100);
      if (percentage > 80) {
        insights.push({
          id: '2', type: 'warning', title: 'Monthly Budget Limit Warning',
          description: `You have consumed ${percentage}% of your student allowance target (${totalExpenses.toLocaleString()} / ${budget.monthly_budget.toLocaleString()} RWF). Limit entertainment and eat at university canteen.`
        });
      } else {
        insights.push({
          id: '2', type: 'tip', title: 'Student Budget on Track',
          description: `You've utilized ${percentage}% of your monthly allowance with ${(budget.monthly_budget - totalExpenses).toLocaleString()} RWF remaining.`
        });
      }
    }

    const avgDaily = expenses.length > 0 ? Math.round(totalExpenses / 30) : 0;
    insights.push({
      id: '3', type: 'info', title: 'Average Daily Spending',
      description: `You spend approximately ${avgDaily.toLocaleString()} RWF daily on meals, transport, and utilities.`
    });

    insights.push({
      id: '4', type: 'tip', title: 'MTN MoMo & Market Bargaining Tip',
      description: `When buying groceries in Kimironko or Nyabugogo markets, withdrawing cash from MoMo agents or paying directly via merchant code can save withdrawal fees.`
    });

    res.json({ success: true, data: { insights, totalExpenses, byCategory, budget } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// --- MTN Mobile Money (MoMo) integration ---------------------------------
// Reads real MoMo activity (money sent / money received) so the student can
// assign each transaction to a category.

// List the account holder's recent MoMo transactions (pending categorisation first).
router.get('/momo/transactions', authMiddleware, async (req, res) => {
  try {
    const store = db.getStore();
    if (!store.momo_transactions) store.momo_transactions = [];
    const refresh = req.query.refresh === '1' || req.query.refresh === 'true';

    let mine = store.momo_transactions.filter(t => t.user_id === req.user.id);

    if (mine.length === 0 || refresh) {
      const user = store.users.find(u => u.id === req.user.id);
      const fetched = await momoApi.fetchRecentTransactions({ phone: user?.phone, limit: 10 });
      const existingRefs = new Set(mine.map(t => t.external_reference));
      const imported = fetched
        .filter(t => !existingRefs.has(t.external_reference))
        .map(t => ({
          ...t,
          id: uuidv4(),
          user_id: req.user.id,
          status: 'pending',
          category: null,
          created_at: new Date().toISOString()
        }));
      if (imported.length) {
        store.momo_transactions.unshift(...imported);
        db.save();
      }
      mine = store.momo_transactions.filter(t => t.user_id === req.user.id);
    }

    const pending = mine.filter(t => t.status === 'pending');
    res.json({
      success: true,
      data: {
        connected: momoApi.hasLiveHistory,
        credentialsConfigured: momoApi.isConfigured,
        transactions: mine,
        pending,
        pendingCount: pending.length
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Assign a detected MoMo transaction to a category.
// Money sent -> recorded as an expense under that category (and deducted from balance).
// Money received -> recorded as income (added to the account balance).
router.post('/momo/transactions/:id/categorize', authMiddleware, (req, res) => {
  try {
    const { category } = req.body;
    if (!category) {
      return res.status(400).json({ success: false, error: 'Category is required' });
    }

    const store = db.getStore();
    if (!store.momo_transactions) store.momo_transactions = [];
    const tx = store.momo_transactions.find(t => t.id === req.params.id && t.user_id === req.user.id);
    if (!tx) return res.status(404).json({ success: false, error: 'Transaction not found' });
    if (tx.status === 'categorized') {
      return res.status(400).json({ success: false, error: 'Transaction already categorised' });
    }

    let budget = store.budgets.find(b => b.user_id === req.user.id);
    if (!budget) {
      budget = {
        id: uuidv4(),
        user_id: req.user.id,
        balance: 0,
        monthly_budget: 0,
        currency: 'RWF',
        updated_at: new Date().toISOString()
      };
      store.budgets.push(budget);
    }

    const amount = Number(tx.amount) || 0;

    if (tx.type === 'received') {
      // Money received = income added to the account balance.
      budget.balance = Number(budget.balance || 0) + amount;
    } else {
      // Money sent = an expense under the chosen category.
      store.expenses.unshift({
        id: uuidv4(),
        user_id: req.user.id,
        amount,
        category,
        description: tx.description ? `${tx.description} • ${tx.party}` : `MTN MoMo payment to ${tx.party}`,
        date: tx.occurred_at || new Date().toISOString()
      });
      budget.balance = Number(budget.balance || 0) - amount;
    }
    budget.updated_at = new Date().toISOString();

    tx.status = 'categorized';
    tx.category = category;
    tx.categorized_at = new Date().toISOString();
    db.save();

    res.json({ success: true, data: { transaction: tx, budget } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// --- MTN MoMo account verification (real MTN API lookup) ------------------
// Confirms the student's MoMo number by resolving the registered account
// holder name with MTN.

// Get the currently linked MoMo number (if any).
router.get('/momo/verify', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const user = store.users.find(u => u.id === req.user.id);
    res.json({ success: true, data: user?.momo_link || null, configured: momoApi.isConfigured });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Verify and link a MoMo number.
router.post('/momo/verify', authMiddleware, async (req, res) => {
  try {
    const { msisdn } = req.body;
    if (!msisdn) {
      return res.status(400).json({ success: false, error: 'MoMo number is required' });
    }
    const result = await momoApi.verifyAccountHolder(msisdn);
    if (!result.success) {
      return res.status(400).json({ success: false, error: result.error });
    }

    const store = db.getStore();
    const user = store.users.find(u => u.id === req.user.id);
    if (!user) return res.status(404).json({ success: false, error: 'User not found' });

    user.momo_link = {
      msisdn: result.msisdn,
      name: result.name,
      verified_at: new Date().toISOString()
    };
    db.save();

    res.json({ success: true, data: user.momo_link });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Unlink the MoMo number.
router.delete('/momo/verify', authMiddleware, (req, res) => {
  try {
    const store = db.getStore();
    const user = store.users.find(u => u.id === req.user.id);
    if (user) {
      delete user.momo_link;
      db.save();
    }
    res.json({ success: true, data: null });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
