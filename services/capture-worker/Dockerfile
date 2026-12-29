# Disposable passive-capture image (Zone A). One image, three roles: proxy | browser | intel.
# Launched per site by services/api/app/modules/patrol/sandbox.py - never run it by hand with extra privileges.
FROM mcr.microsoft.com/playwright/python:v1.49.0-noble
RUN pip install --no-cache-dir --break-system-packages \
      playwright==1.49.0 dnspython==2.7.0 cryptography==44.0.0 \
      numpy==2.2.1 opencv-python-headless==4.10.0.84
WORKDIR /worker
COPY netguard.py proxy.py intel.py browser.py /worker/
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 HOME=/tmp
USER pwuser
ENTRYPOINT ["python3"]
