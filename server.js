require("dotenv").config();

const express = require("express");

const { generateEwayBill } = require("./services/ewayService");

const { saveEwayBill } = require("./repositories/ewayRepo");

const downloadPDF = require("./services/downloadPdf");

const app = express();

app.use(express.json());

// serve pdf folder publicly
app.use("/eway-pdfs", express.static("uploads/eway-pdfs"));

app.post("/generate-eway", async (req, res) => {
  try {

    const payload = req.body;

    // generate eway bill
    const apiResponse = await generateEwayBill(payload);

    const result = apiResponse.results;

    if (!result || result.status !== "Success") {
      return res.status(400).json({
        success: false,
        error: result
      });
    }

    const message = result.message;

    // PDF URL from API
    const pdfUrl = `https://${message.url}`;

    // download pdf
    const pdfData = await downloadPDF(
      pdfUrl,
      message.ewayBillNo
    );

    // save in db
    await saveEwayBill({
      ewayBillNo: message.ewayBillNo,
      ewayBillDate: message.ewayBillDate,
      validUpto: message.validUpto,
      requestId: result.requestId,
      status: result.status,
      pdfUrl: pdfUrl,
      pdfLocalPath: pdfData.filePath,
      rawResponse: apiResponse
    });

    res.json({
      success: true,
      ewayBillNo: message.ewayBillNo,
      pdfUrl: pdfUrl,

      // local server URL
      localPdf: `/eway-pdfs/${pdfData.fileName}`
    });

  } catch (err) {

    console.error(err.response?.data || err.message);

    res.status(500).json({
      success: false,
      error: err.response?.data || err.message
    });
  }
});

app.listen(process.env.PORT, () => {
  console.log(`Server running on port ${process.env.PORT}`);
});