"""Convert a locally downloaded OurAirports airports.csv into Mio's offline catalogue.
Run from project root: python scripts/import-airports.py path/to/airports.csv
No network requests. Source: https://ourairports.com/data/ (public domain).
"""
import csv, json, math, re, sys
from pathlib import Path

def convert(source):
    records = {}
    with open(source, encoding='utf-8-sig', newline='') as f:
        reader = csv.DictReader(f)
        required = {'type','name','latitude_deg','longitude_deg','iso_country','municipality','scheduled_service','iata_code'}
        if not required.issubset(reader.fieldnames or []):
            raise ValueError('Expected the original OurAirports airports.csv format.')
        for row in reader:
            code = row['iata_code'].strip().upper()
            country = row['iso_country'].strip().upper()
            if row['type'] not in {'small_airport','medium_airport','large_airport'} or row['scheduled_service'] != 'yes' or not re.fullmatch('[A-Z]{3}',code) or not re.fullmatch('[A-Z]{2}',country):
                continue
            try:
                lat, lon = float(row['latitude_deg']), float(row['longitude_deg'])
            except ValueError:
                continue
            if not (math.isfinite(lat) and math.isfinite(lon) and abs(lat)<=90 and abs(lon)<=180):
                continue
            name = row['name'].strip()[:160]
            city = (row['municipality'].strip() or name)[:85]
            if not city:
                continue
            records.setdefault(code,dict(code=code, city=city, country=country, name=name, lat=round(lat,5), lon=round(lon,5)))
    return sorted(records.values(), key=lambda x:x['code'])

if __name__ == '__main__':
    if len(sys.argv)!=2:
        raise SystemExit('Usage: python scripts/import-airports.py path/to/airports.csv')
    rows=convert(sys.argv[1])
    if not rows:
        raise SystemExit('No qualifying airports found. Existing catalogue unchanged.')
    target=Path(__file__).resolve().parent.parent/'public'/'departure'/'airports-world.json'
    temp=target.with_suffix('.tmp')
    temp.write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
    temp.replace(target)
    print(f'Imported {len(rows)} scheduled-service airport records to {target}. Verify current flight availability separately.')
