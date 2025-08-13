// ====== CONFIG ======
const GEMINI_API_KEY = "AIzaSyAHaaU8OM60Re-AaAP3pwMo6EAau3g32cA"; // <-- Replace with your key
const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`;

// ====== Extract text from PDF using PDF.js ======
async function extractTextFromPDF(file) {
  const pdfData = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjsLib.getDocument({ data: pdfData }).promise;

  let textContent = "";
  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const strings = content.items.map(item => item.str);
    textContent += strings.join(" ") + "\n";
  }
  return textContent;
}

// ====== Call Gemini to generate MCQs ======
async function generateMCQs(resumeText) {
  const prompt = `
Given the following resume text:
${resumeText}

Generate exactly 5 multiple-choice questions (with 4 options labeled A-D).
Include the correct answer key.
Respond in JSON format:
[
  {
    "question": "...",
    "options": { "A": "...", "B": "...", "C": "...", "D": "..." },
    "answer": "A"
  }
]
  `;

  const response = await fetch(GEMINI_API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }]
    })
  });

  const data = await response.json();
  let textOutput = data?.candidates?.[0]?.content?.parts?.[0]?.text || "[]";

  // Remove possible code block formatting
  textOutput = textOutput.replace(/```json|```/g, "").trim();

  try {
    return JSON.parse(textOutput);
  } catch {
    console.error("Failed to parse Gemini output:", textOutput);
    return [];
  }
}

// ====== Render quiz in HTML ======
function renderQuiz(questions) {
  const quizDiv = document.getElementById("quiz");
  quizDiv.innerHTML = "";
  questions.forEach((q, idx) => {
    const qDiv = document.createElement("div");
    qDiv.innerHTML = `<p><strong>Q${idx + 1}:</strong> ${q.question}</p>`;
    for (let opt in q.options) {
      qDiv.innerHTML += `
        <label>
          <input type="radio" name="q${idx}" value="${opt}">
          ${opt}: ${q.options[opt]}
        </label><br>
      `;
    }
    quizDiv.appendChild(qDiv);
    quizDiv.appendChild(document.createElement("hr"));
  });

  // Submit button
  const submitBtn = document.createElement("button");
  submitBtn.textContent = "Submit Answers";
  submitBtn.onclick = () => calculateScore(questions);
  quizDiv.appendChild(submitBtn);
}

// ====== Calculate score ======
function calculateScore(questions) {
  let score = 0;
  questions.forEach((q, idx) => {
    const selected = document.querySelector(`input[name="q${idx}"]:checked`);
    if (selected && selected.value === q.answer) {
      score++;
    }
  });

  document.getElementById("result").textContent = `Your Score: ${score} / ${questions.length}`;
}

// ====== Event listener ======
document.getElementById("processBtn").addEventListener("click", async () => {
  const file = document.getElementById("fileInput").files[0];
  if (!file) {
    alert("Please upload a PDF resume first.");
    return;
  }

  document.getElementById("quiz").innerHTML = "Processing resume...";
  const resumeText = await extractTextFromPDF(file);
  const questions = await generateMCQs(resumeText);

  if (questions.length > 0) {
    renderQuiz(questions);
  } else {
    document.getElementById("quiz").innerHTML = "Could not generate quiz.";
  }
});
