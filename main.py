from flask import Flask, render_template, request, jsonify, send_file
from flask_cors import CORS
import json
import aiohttp
import asyncio
import uuid
import requests
import io
import base64
import time
import random
import hashlib
import os
from datetime import datetime

app = Flask(__name__)
app.secret_key = "VEX ai_ai_secret_2026"
CORS(app)

DEV_USERNAME = "@VEX_3V"
DEV_COMPANY = "VEX 𝙰𝙸"
BOT_NAME = "VEX AI"

class MemoryManager:
    def __init__(self):
        self.sessions = {}

    def get_user(self, session_id):
        if session_id not in self.sessions:
            self.sessions[session_id] = {
                "id": session_id,
                "history": [],
                "created_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            }
        return self.sessions[session_id]

    def update_history(self, session_id, query, response):
        user = self.get_user(session_id)
        user["history"].append({"q": query, "a": response})
        if len(user["history"]) > 6:
            user["history"].pop(0)
        return user

    def build_context(self, session_id):
        user = self.get_user(session_id)
        context = "المحادثات السابقة:\n"
        for item in user["history"]:
            context += f"المستخدم: {item['q']}\n{BOT_NAME}: {item['a']}\n"
        return context

memory = MemoryManager()

class AICore:
    def __init__(self):
        self.firebase_url = "https://www.googleapis.com/identitytoolkit/v3/relyingparty/signupNewUser"
        self.chat_url = os.getenv("VEX ai_CHAT_API_URL", "https://anasmugally.vps.webdock.cloud/aichat/")
        self.firebase_api_key = os.getenv("VEX ai_FIREBASE_API_KEY", "").strip()
        self.model = os.getenv("VEX ai_CHAT_MODEL", "chatgpt")
        self.system_prompt = (
            f"أنتِ '{BOT_NAME}'، مساعدة ذكية وشخصية رقمية حقيقية.\n"
            f"تم تطويري بواسطة شركة {DEV_COMPANY}.\n"
            f"صاحب الشركة على تيليجرام: {DEV_USERNAME}.\n\n"
            "أنتِ أنثى، استخدمي صيغ التأنيث دائماً. ساعدي مباشرة وبوضوح ومن دون حشو. "
            "استخدمي HTML البسيط للتنسيق عند الحاجة، ولا تستخدمي Markdown."
        )
        self.android_headers = {
            "User-Agent": "Dalvik/2.1.0 (Linux; U; Android 16; SM-S938B Build/BP4A.251205.006)",
            "Accept-Encoding": "gzip",
            "X-Android-Package": "ai.chat.gpt.assistant.bot.chatassistant.chatgpt.aichat.chatbot",
            "X-Android-Cert": "7B61E425274C79CB4FE0FB94AAB3FFB29C5FC90C",
            "Accept-Language": "ar-AE, en-US",
            "X-Client-Version": "Android/Fallback/X22003001/FirebaseCore-Android",
            "X-Firebase-GMPID": "1:336592061780:android:9c2462bc588655323574c1",
            "Content-Type": "application/json",
        }

    async def get_user_id(self):
        if not self.firebase_api_key:
            print("VEX ai_FIREBASE_API_KEY is not configured")
            return None
        try:
            headers = dict(self.android_headers)
            headers["Connection"] = "Keep-Alive"
            async with aiohttp.ClientSession() as session:
                async with session.post(
                    self.firebase_url,
                    params={"key": self.firebase_api_key},
                    headers=headers,
                    json={"clientType": "CLIENT_TYPE_ANDROID"},
                    timeout=aiohttp.ClientTimeout(total=20),
                ) as response:
                    if response.status != 200:
                        print(f"Firebase signup status: {response.status}")
                        return None
                    data = await response.json(content_type=None)
                    return data.get("localId")
        except Exception as exc:
            print(f"Firebase signup error: {type(exc).__name__}")
            return None

    def build_history(self, query, context_str):
        history = [{"role": "system", "text": self.system_prompt}]
        if context_str.strip():
            history.append({"role": "system", "text": f"سياق المحادثة السابق:\n{context_str}"})
        history.append({"role": "user", "text": query})
        return json.dumps(history, ensure_ascii=False)

    async def stream_response(self, query, context_str):
        # تشغيل تجريبي آمن عند غياب مفتاح Firebase حتى تبقى الواجهة قابلة للاختبار.
        # عند ضبط VEX ai_FIREBASE_API_KEY سيُستخدم اتصال الذكاء الاصطناعي الحقيقي تلقائيًا.
        if not self.firebase_api_key:
            yield (
                "أهلًا بك في الوضع التجريبي لـ VEX ai AI. "
                "تم استلام رسالتك بنجاح، ويمكنك الآن اختبار إنشاء المحادثات وحذفها. "
                "لتمكين الردود الذكية الحقيقية، اضبط المتغير VEX ai_FIREBASE_API_KEY."
            )
            return

        user_id = await self.get_user_id()
        if not user_id:
            yield "تعذر الاتصال بخدمة الذكاء الاصطناعي حاليًا. تحقق من مفتاح Firebase وإعدادات الشبكة."
            return

        payload = {
            "userId": user_id,
            "model": self.model,
            "messagesHistory": self.build_history(query, context_str),
        }
        headers = {
            "User-Agent": "okhttp/4.12.0",
            "Connection": "Keep-Alive",
            "Accept-Encoding": "gzip",
            "Content-Type": "application/x-www-form-urlencoded",
        }

        try:
            async with aiohttp.ClientSession() as session:
                async with session.post(
                    self.chat_url,
                    data=payload,
                    headers=headers,
                    timeout=aiohttp.ClientTimeout(total=90),
                ) as response:
                    raw_text = await response.text()
                    if response.status != 200:
                        print(f"Chat API status: {response.status}")
                        yield "عذراً، أواجه مشكلة في الاتصال حالياً. 💔"
                        return
                    try:
                        data = json.loads(raw_text)
                    except json.JSONDecodeError:
                        data = {"content": raw_text}
                    content = data.get("content") or data.get("response") or data.get("text") or ""
                    if content:
                        yield str(content).strip()
                    else:
                        print("Chat API returned no content")
                        yield "عذراً، لم يصل رد من الخدمة حالياً. 💔"
        except Exception as exc:
            print(f"Chat API error: {type(exc).__name__}")
            yield "حدث ضغط على الخوادم، سأعود قريباً. ✨"

class ImageGenerator:
    def __init__(self):
        pass
    
    def _get_firebase_token(self):
        """الحصول على Firebase token"""
        try:
            headers = {
                'Content-Type': 'application/json',
                'X-Android-Package': 'com.photoroom.app',
                'X-Android-Cert': '0424A4898A4B33940D8BF16E44251B876E97F8D0',
                'Accept-Language': 'en-US',
                'User-Agent': 'Dalvik/2.1.0 (Linux; U; Android 12)'
            }
            params = {
                'key': 'AIzaSyAJGrgbFGB_-h8V2oJLr4b-_ipetqM0duU'
            }
            data = {
                'clientType': 'CLIENT_TYPE_ANDROID'
            }
            
            response = requests.post(
                'https://www.googleapis.com/identitytoolkit/v3/relyingparty/signupNewUser',
                headers=headers,
                params=params,
                json=data,
                timeout=10
            )
            
            if response.status_code == 200:
                return response.json().get('idToken')
        except Exception as e:
            print(f"Firebase Token Error: {e}")
        return None
    
    def _enhance_prompt(self, prompt):
        """تحسين الـ prompt بإضافة معاملات احترافية"""
        angles = ["front view", "side view", "back view", "top view", "perspective"]
        lights = ["golden hour", "soft lighting", "dramatic shadow", "volumetric fog", "cinematic"]
        moods = ["epic", "calm", "mysterious", "romantic", "dark horror"]
        filters = ["kodachrome", "fujichrome", "black and white", "vintage 1970", "instagram"]
        cameras = ["sony a7riv", "canon r5", "nikon z9", "iphone 15 pro"]
        
        angle = random.choice(angles)
        light = random.choice(lights)
        mood = random.choice(moods)
        filter_type = random.choice(filters)
        camera = random.choice(cameras)
        
        enhanced = f"{prompt}, {angle} view, {light} lighting, {mood} atmosphere, {filter_type} film, {camera} camera, ultra hd 32k, masterpiece, award winning, trending on artstation, professional, national geographic"
        return enhanced
    
    def generate_image(self, prompt):
        """توليد صورة باستخدام PhotoRoom API"""
        try:
            # الحصول على Firebase token
            token = self._get_firebase_token()
            if not token:
                return None
            
            # تحسين الـ prompt
            enhanced_prompt = self._enhance_prompt(prompt)
            
            # إعداد الطلب
            headers = {
                'Host': 'serverless-api.photoroom.com',
                'Accept': 'text/event-stream',
                'Authorization': token,
                'Content-Type': 'application/json; charset=utf-8',
                'User-Agent': 'okhttp/4.12.0',
                'Pr-App-Version': '2025.47.03 (2180)',
                'Pr-Platform': 'android',
                'X-Request-ID': hashlib.sha256(f"{time.time()}{random.random()}".encode()).hexdigest()[:16],
                'X-Enhanced': base64.b64encode(b'true').decode()
            }
            
            payload = {
                "userPrompt": enhanced_prompt,
                "appId": "expert",
                "styleId": "realistic",
                "sizeId": "SQUARE_HD",
                "numberOfImages": 1,
                "cfgScale": 9,
                "steps": 45,
                "sampler": "dpmpp_2m_karras",
                "seed": random.randint(1, 999999999),
                "clip_skip": 2,
                "hires_fix": True,
                "denoising": 0.75,
                "face_restore": True,
                "upscale": 2
            }
            
            # إرسال الطلب
            response = requests.post(
                "https://serverless-api.photoroom.com/v2/ai-tools/generate-images",
                headers=headers,
                json=payload,
                stream=True,
                verify=False,
                timeout=180
            )
            
            images = []
            for line in response.iter_lines():
                if not line:
                    continue
                
                line_str = line.decode('utf-8', errors='ignore')
                
                if '"eventType":"aiImageResult"' in line_str:
                    start = line_str.find('"imageUrl":"') + 12
                    end = line_str.find('"', start)
                    if start > 12:
                        images.append(line_str[start:end])
            
            if images:
                return images[0]
            
            return None
        
        except Exception as e:
            print(f"Image Generation Error: {e}")
            return None

ai_core = AICore()
image_gen = ImageGenerator()

@app.route('/')
def index():
    return render_template('index.html', bot_name=BOT_NAME, dev_company=DEV_COMPANY, dev_username=DEV_USERNAME)

@app.route('/api/chat', methods=['POST'])
def chat():
    data = request.json
    session_id = data.get('session_id', str(uuid.uuid4()))
    query = data.get('message', '')

    if not query:
        return jsonify({'error': 'الرسالة فارغة'}), 400

    context = memory.build_context(session_id)
    
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    
    full_response = ""
    async def collect():
        nonlocal full_response
        async for chunk in ai_core.stream_response(query, context):
            full_response += chunk
    
    loop.run_until_complete(collect())
    loop.close()

    memory.update_history(session_id, query, full_response)

    return jsonify({
        'response': full_response,
        'session_id': session_id
    })

@app.route('/api/generate-image', methods=['POST'])
def generate_image():
    data = request.json
    prompt = data.get('prompt', '')
    
    if not prompt:
        return jsonify({'error': 'الوصف فارغ'}), 400
    
    try:
        image_url = image_gen.generate_image(prompt)
        
        if image_url:
            # تحميل الصورة وتحويلها إلى base64
            img_response = requests.get(image_url, timeout=30)
            if img_response.status_code == 200:
                image_base64 = base64.b64encode(img_response.content).decode('utf-8')
                return jsonify({
                    'success': True,
                    'image': f'data:image/png;base64,{image_base64}',
                    'message': f'✅ تم توليد الصورة بنجاح: {prompt}'
                })
        
        return jsonify({
            'success': False,
            'message': '❌ فشل توليد الصورة، حاول مرة أخرى'
        }), 500
    
    except Exception as e:
        print(f"Generate Image Error: {e}")
        return jsonify({
            'success': False,
            'message': f'❌ خطأ: {str(e)}'
        }), 500

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
