const app = require('./src/app');

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Phước Sanh Pharma đang chạy tại http://localhost:${PORT}`);
});
