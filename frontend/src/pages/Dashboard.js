import React, { useState, useEffect } from 'react';
import { 
  Container, Grid, Paper, Typography, Box, Card, CardContent,
  List, ListItem, ListItemText, ListItemSecondaryAction,
  Divider, CircularProgress, Alert
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import { format } from 'date-fns';
import { tr, enUS } from 'date-fns/locale';
import { Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';

// Register Chart.js components
ChartJS.register(ArcElement, Tooltip, Legend);

function Dashboard() {
  const { t, i18n } = useTranslation();
  const [upcomingChecks, setUpcomingChecks] = useState([]);
  const [recentTrades, setRecentTrades] = useState([]);
  const [summary, setSummary] = useState({
    totalChecks: 0,
    totalAmount: 0,
    dueThisMonth: 0
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  const locale = i18n.language === 'tr' ? tr : enUS;

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        
        // Fetch upcoming checks
        const checksResponse = await axios.get('/api/checks/upcoming-due');
        setUpcomingChecks(checksResponse.data);
        
        // Fetch recent trades
        const tradesResponse = await axios.get('/api/trades', { 
          params: { limit: 5, page: 1 } 
        });
        setRecentTrades(tradesResponse.data.trades);
        
        // Calculate summary data
        const totalChecks = checksResponse.data.length;
        let totalAmount = 0;
        let dueThisMonth = 0;
        
        const now = new Date();
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        
        checksResponse.data.forEach(check => {
          totalAmount += check.amount;
          
          const dueDate = new Date(check.dueDate);
          if (dueDate >= monthStart && dueDate <= monthEnd) {
            dueThisMonth += check.amount;
          }
        });
        
        setSummary({
          totalChecks,
          totalAmount,
          dueThisMonth
        });
        
        setLoading(false);
      } catch (err) {
        console.error('Error fetching dashboard data:', err);
        setError(t('app.error'));
        setLoading(false);
      }
    };
    
    fetchDashboardData();
  }, [t, i18n.language]);
  
  // Chart data for payment methods distribution
  const chartData = {
    labels: [
      t('trades.paymentMethods.check'),
      t('trades.paymentMethods.wire'),
      t('trades.paymentMethods.cash')
    ],
    datasets: [
      {
        data: [
          recentTrades.filter(trade => trade.paymentMethod === 'check').length,
          recentTrades.filter(trade => trade.paymentMethod === 'wire').length,
          recentTrades.filter(trade => trade.paymentMethod === 'cash').length
        ],
        backgroundColor: [
          'rgba(54, 162, 235, 0.6)',
          'rgba(75, 192, 192, 0.6)',
          'rgba(255, 206, 86, 0.6)'
        ],
        borderColor: [
          'rgba(54, 162, 235, 1)',
          'rgba(75, 192, 192, 1)',
          'rgba(255, 206, 86, 1)'
        ],
        borderWidth: 1,
      },
    ],
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 5 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ mt: 3 }}>
        {error}
      </Alert>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Typography variant="h4" gutterBottom>
        {t('dashboard.title')}
      </Typography>
      
      <Grid container spacing={3}>
        {/* Summary Cards */}
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                {t('dashboard.totalChecks')}
              </Typography>
              <Typography variant="h3">
                {summary.totalChecks}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                {t('dashboard.totalAmount')}
              </Typography>
              <Typography variant="h5">
                {new Intl.NumberFormat(i18n.language, { 
                  style: 'currency', 
                  currency: 'TRY' 
                }).format(summary.totalAmount)}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography color="textSecondary" gutterBottom>
                {t('dashboard.dueThisMonth')}
              </Typography>
              <Typography variant="h5">
                {new Intl.NumberFormat(i18n.language, { 
                  style: 'currency', 
                  currency: 'TRY' 
                }).format(summary.dueThisMonth)}
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        
        {/* Upcoming Checks */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2, height: '100%' }}>
            <Typography variant="h6" gutterBottom>
              {t('dashboard.upcomingChecks')}
            </Typography>
            <Divider sx={{ mb: 2 }} />
            
            {upcomingChecks.length > 0 ? (
              <List>
                {upcomingChecks.slice(0, 5).map((check) => (
                  <React.Fragment key={check._id}>
                    <ListItem>
                      <ListItemText
                        primary={`#${check.checkNumber}`}
                        secondary={check.bankName}
                      />
                      <ListItemSecondaryAction>
                        <Box sx={{ textAlign: 'right' }}>
                          <Typography variant="body2">
                            {format(new Date(check.dueDate), 'P', { locale })}
                          </Typography>
                          <Typography variant="body1">
                            {new Intl.NumberFormat(i18n.language, { 
                              style: 'currency', 
                              currency: 'TRY' 
                            }).format(check.amount)}
                          </Typography>
                        </Box>
                      </ListItemSecondaryAction>
                    </ListItem>
                    <Divider component="li" />
                  </React.Fragment>
                ))}
              </List>
            ) : (
              <Typography variant="body2" color="textSecondary" align="center">
                {t('checks.noChecks')}
              </Typography>
            )}
          </Paper>
        </Grid>
        
        {/* Payment Methods Chart */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2, height: '100%', display: 'flex', flexDirection: 'column' }}>
            <Typography variant="h6" gutterBottom>
              {t('trades.paymentMethod')}
            </Typography>
            <Divider sx={{ mb: 2 }} />
            
            <Box sx={{ flexGrow: 1, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
              {recentTrades.length > 0 ? (
                <Box sx={{ height: 250, width: '100%' }}>
                  <Doughnut data={chartData} options={{ maintainAspectRatio: false }} />
                </Box>
              ) : (
                <Typography variant="body2" color="textSecondary" align="center">
                  {t('trades.noTrades')}
                </Typography>
              )}
            </Box>
          </Paper>
        </Grid>
      </Grid>
    </Container>
  );
}

export default Dashboard;