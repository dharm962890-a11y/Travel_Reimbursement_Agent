import os
import json
import math
from typing import List, Dict, Any
from google import genai
from app.config import settings

POLICY_FILE = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "travel_policy.md")
CACHE_FILE = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "policy_embeddings.json")

class PolicyVectorStore:
    def __init__(self):
        self.chunks: List[Dict[str, Any]] = []
        self.client = None
        
        # Load chunks from policy markdown
        self._load_policy_chunks()
        
        # Initialize Google GenAI client if API key is present
        if settings.GEMINI_API_KEY:
            try:
                self.client = genai.Client(api_key=settings.GEMINI_API_KEY)
            except Exception as e:
                print("Failed to initialize GenAI client in Vector Store:", e)
                
        # Load or generate embeddings
        self._initialize_embeddings()

    def _load_policy_chunks(self):
        """Splits the travel_policy.pdf or travel_policy.md file into logical segments with rule IDs."""
        pdf_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "travel_policy.pdf")
        if os.path.exists(pdf_path):
            try:
                import pypdf
                import re
                reader = pypdf.PdfReader(pdf_path)
                content = ""
                for page in reader.pages:
                    page_text = page.extract_text()
                    if page_text:
                        content += page_text + "\n"
                
                # Split content into sections based on headings (e.g. "1. ", "2. ", "3. ", "4. ", "5. ", "6. ")
                sections = re.split(r'\n(?=\d\.\s)', content)
                for i, sec in enumerate(sections):
                    if not sec.strip():
                        continue
                    lines = sec.split("\n")
                    title = lines[0].strip()
                    body = "\n".join(lines[1:]).strip()
                    
                    policy_refs = []
                    if "POL-" in body:
                        policy_refs = list(set(re.findall(r"POL-[A-Z0-9\-]+", body)))
                    
                    self.chunks.append({
                        "id": f"chunk_pdf_{i}",
                        "title": title,
                        "text": f"### {title}\n{body}",
                        "policy_refs": policy_refs,
                        "embedding": None
                    })
                print(f"Loaded {len(self.chunks)} policy chunks from PDF.")
                return
            except Exception as e:
                print("Failed to load chunks from PDF, falling back to MD file:", e)

        # Fallback to travel_policy.md
        if not os.path.exists(POLICY_FILE):
            print("Policy file not found at:", POLICY_FILE)
            return

        with open(POLICY_FILE, "r", encoding="utf-8") as f:
            content = f.read()

        # Split policy file by headers (##)
        sections = content.split("\n## ")
        for i, sec in enumerate(sections):
            if not sec.strip():
                continue
            
            # Format title and content
            lines = sec.split("\n")
            title = lines[0].strip()
            body = "\n".join(lines[1:]).strip()
            
            # Extract rule citations
            policy_refs = []
            if "POL-" in body:
                import re
                refs = re.findall(r"POL-[A-Z0-9\-]+", body)
                policy_refs = list(set(refs))
                
            self.chunks.append({
                "id": f"chunk_{i}",
                "title": title,
                "text": f"### {title}\n{body}",
                "policy_refs": policy_refs,
                "embedding": None
            })
            
        print(f"Loaded {len(self.chunks)} policy chunks from MD.")

    def _initialize_embeddings(self):
        """Loads cached embeddings from disk or calls Gemini API to embed them."""
        # Try loading from cache
        if os.path.exists(CACHE_FILE):
            try:
                with open(CACHE_FILE, "r", encoding="utf-8") as f:
                    cache_data = json.load(f)
                    
                # Map cached embeddings back to chunks
                for chunk in self.chunks:
                    c_id = chunk["id"]
                    if c_id in cache_data:
                        chunk["embedding"] = cache_data[c_id]
                print("Loaded policy embeddings from cache.")
                return
            except Exception as e:
                print("Error loading embedding cache:", e)

        # Generate embeddings if client is available
        if self.client:
            print("Generating embeddings via text-embedding-004...")
            cache_data = {}
            for chunk in self.chunks:
                try:
                    result = self.client.models.embed_content(
                        model="text-embedding-004",
                        contents=chunk["text"]
                    )
                    # Handle multiple forms of embedding returns
                    if hasattr(result, "embeddings") and len(result.embeddings) > 0:
                        embedding = result.embeddings[0].values
                    elif hasattr(result, "embedding") and hasattr(result.embedding, "values"):
                        embedding = result.embedding.values
                    else:
                        embedding = result.embeddings.values
                        
                    chunk["embedding"] = embedding
                    cache_data[chunk["id"]] = embedding
                except Exception as e:
                    print(f"Failed to embed chunk {chunk['id']}:", e)
                    
            # Save cache
            if cache_data:
                try:
                    os.makedirs(os.path.dirname(CACHE_FILE), exist_ok=True)
                    with open(CACHE_FILE, "w", encoding="utf-8") as f:
                        json.dump(cache_data, f)
                    print("Cached generated policy embeddings.")
                except Exception as e:
                    print("Failed to save embedding cache:", e)
        else:
            print("No Gemini Client available. Embeddings generation skipped. Falling back to keyword retrieval.")

    def _cosine_similarity(self, v1: List[float], v2: List[float]) -> float:
        dot_product = sum(a * b for a, b in zip(v1, v2))
        magnitude_v1 = math.sqrt(sum(a * a for a in v1))
        magnitude_v2 = math.sqrt(sum(b * b for b in v2))
        if magnitude_v1 == 0 or magnitude_v2 == 0:
            return 0.0
        return dot_product / (magnitude_v1 * magnitude_v2)

    def search(self, query: str, top_k: int = 3) -> List[Dict[str, Any]]:
        """Searches policy chunks using embeddings or keyword fallback."""
        if not self.chunks:
            return []
            
        # Try Embedding search
        if self.client:
            try:
                # Embed query
                q_res = self.client.models.embed_content(
                    model="text-embedding-004",
                    contents=query
                )
                if hasattr(q_res, "embeddings") and len(q_res.embeddings) > 0:
                    q_emb = q_res.embeddings[0].values
                elif hasattr(q_res, "embedding") and hasattr(q_res.embedding, "values"):
                    q_emb = q_res.embedding.values
                else:
                    q_emb = q_res.embeddings.values
                    
                # Calculate similarities
                results = []
                for chunk in self.chunks:
                    if chunk["embedding"]:
                        sim = self._cosine_similarity(q_emb, chunk["embedding"])
                        results.append((sim, chunk))
                
                # Sort and return
                results.sort(key=lambda x: x[0], reverse=True)
                return [
                    {**item[1], "score": item[0]}
                    for item in results[:top_k]
                ]
            except Exception as e:
                print("Embedding search failed, falling back to keyword search:", e)
                
        # Keyword search fallback
        results = []
        query_words = set(query.lower().split())
        for chunk in self.chunks:
            text_lower = chunk["text"].lower()
            matches = sum(1 for w in query_words if w in text_lower)
            if matches > 0:
                score = matches / len(query_words)
                results.append((score, chunk))
                
        results.sort(key=lambda x: x[0], reverse=True)
        return [
            {**item[1], "score": item[0]}
            for item in results[:top_k]
        ]

# Global vector store instance
policy_vector_store = PolicyVectorStore()

def lookup_policy(query: str, limit: int = 3) -> List[Dict[str, Any]]:
    """Helper function to execute lookup."""
    return policy_vector_store.search(query, limit)
