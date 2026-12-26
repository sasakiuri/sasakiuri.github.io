import { ExternalLink } from "@/components/external-link/external-link";
import { siteConfig } from "@/config/site";
import groups from "@/content/works.json";

export default function WorksPage() {
  return (
    <main>
      <h1>作ったもの</h1>
      <nav aria-label="目次">
        <ul>
          <li>
            <a href="#lath">Lath（数学の証明）</a>
          </li>
          {groups.map(({ id, title }) => (
            <li key={id}>
              <a href={`#${id}`}>{title}</a>
            </li>
          ))}
        </ul>
      </nav>
      <hr />
      <h2 id="lath">
        <ExternalLink href="https://github.com/sasakiuri/lath">Lath</ExternalLink>
      </h2>
      <p>
        数学の証明を、ふだん紙に書くときに近い形で記述するための言語です。証明の各段階をその場で確認し、さらに証明全体を
        Lean に変換して検証します。
      </p>
      <hr />
      <h2>
        <ExternalLink href="https://github.com/sasakiuri/oss">oss</ExternalLink>
      </h2>
      <p>
        射撃競技のための Saika、Nilay
        のウェブサイト、開発に使うツールをまとめたリポジトリです。各パッケージ名からソースコードを開けます。
      </p>
      {groups.map(({ id, title, packages }) => (
        <section key={id} aria-labelledby={id}>
          <h3 id={id}>{title}</h3>
          <dl>
            {packages.map(({ name, description }) => (
              <div key={name}>
                <dt>
                  <ExternalLink href={`https://github.com/sasakiuri/oss/tree/1.x/packages/${name}`}>
                    {name}
                  </ExternalLink>
                </dt>
                <dd>{description}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      <hr />
      <p>
        <a href={siteConfig.path}>ホームページに戻る</a>
      </p>
    </main>
  );
}
